package dev.zemco.schemalens.modeling.nodes

import dev.zemco.schemalens.modeling.constraints.normalizedConstraintName
import dev.zemco.schemalens.modeling.diagrams.removeEdgesFromLoadedDiagrams
import dev.zemco.schemalens.modeling.diagrams.removeNodesFromLoadedDiagrams
import dev.zemco.schemalens.modeling.edges.DataModelEdge
import dev.zemco.schemalens.modeling.edges.DataModelEdgeConstraintNamesDto
import dev.zemco.schemalens.modeling.edges.DataModelEdgeDto
import dev.zemco.schemalens.modeling.edges.DataModelEdgeWriteService
import dev.zemco.schemalens.modeling.edges.updateConstraintNames
import dev.zemco.schemalens.modeling.fields.DataModelEdgeField
import dev.zemco.schemalens.modeling.fields.DataModelField
import dev.zemco.schemalens.modeling.fields.DataModelFieldDataTypeParameterService
import dev.zemco.schemalens.modeling.fields.DataModelFieldInputDto
import dev.zemco.schemalens.modeling.fields.DataModelNodeField
import dev.zemco.schemalens.modeling.fields.DataModelNodeFieldEditRequestInvalidException
import dev.zemco.schemalens.modeling.fields.DataModelUnifiedField
import dev.zemco.schemalens.modeling.fields.DataModelUnifiedFieldInputDto
import dev.zemco.schemalens.modeling.fields.validateFieldNames
import dev.zemco.schemalens.modeling.fields.validateNodeFieldNames
import dev.zemco.schemalens.modeling.models.CascadeChanges
import dev.zemco.schemalens.modeling.models.DataModel
import dev.zemco.schemalens.modeling.models.DataModelAccess
import dev.zemco.schemalens.modeling.models.DataModelCascadeService
import dev.zemco.schemalens.modeling.models.DataModelEdgeCascadeMutationService
import dev.zemco.schemalens.modeling.models.DataModelLoader
import dev.zemco.schemalens.modeling.models.DataModelModificationDto
import dev.zemco.schemalens.modeling.models.normalizedComment
import dev.zemco.schemalens.modeling.types.DataModelDataType
import jakarta.persistence.EntityManager
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class DataModelNodeServiceImpl(
    private val modelLoader: DataModelLoader,
    private val nodeRepository: DataModelNodeRepository,
    private val entityManager: EntityManager,
    private val cascadeService: DataModelCascadeService,
    private val edgeCascadeMutationService: DataModelEdgeCascadeMutationService,
    private val edgeWriteService: DataModelEdgeWriteService,
    private val fieldDataTypeParameterService: DataModelFieldDataTypeParameterService,
) : DataModelNodeService {

    private enum class PrimaryKeyChange { NONE, TYPE_ONLY, STRUCTURAL }

    @Transactional
    override fun createNode(modelId: Long, dto: DataModelNodeDefinitionInputDto): DataModelNodeDto {
        val model = modelLoader.loadTree(modelId, DataModelAccess.WRITE)
        val normalizedName = dto.name.trim()

        if (model.findNodeByNameOrNull(normalizedName) != null) {
            throw NodeExistsException(normalizedName)
        }

        validateFieldNames(dto.fields.map { it.name })

        val node = nodeRepository.save(
            DataModelNode(
                modelId = model.id!!,
                model = model,
                name = normalizedName,
                comment = dto.comment.normalizedComment(),
                primaryKeyName = dto.primaryKeyName.normalizedConstraintName(),
            )
        )
        model.nodes.add(node)
        node.nodeFields.addAll(dto.fields.map { it.toEntityWithParameters(model, node) })
        node.nodeFields.forEach(entityManager::persist)

        return DataModelNodeDto.from(node)
    }

    @Transactional
    override fun updateNodeDefinition(modelId: Long, nodeId: Long, dto: DataModelNodeDefinitionInputDto): DataModelModificationDto {
        val model = modelLoader.loadTree(modelId, DataModelAccess.WRITE)
        val normalizedName = dto.name.trim()
        val existingNode = model.findNodeByNameOrNull(normalizedName)

        if (existingNode != null && existingNode.id != nodeId) {
            throw NodeExistsException(normalizedName)
        }

        val node = model.findNode(nodeId)
        val (toUpdate, toInsert) = dto.fields.partition { it.fieldId != null }
        val updateById = toUpdate.associateBy { it.fieldId!! }
        val existingFieldIds = node.nodeFields.map { it.id!! }.toSet()

        if (updateById.size != toUpdate.size || !existingFieldIds.containsAll(updateById.keys)) {
            throw DataModelNodeFieldEditRequestInvalidException(nodeId)
        }

        val incomingEdges = model.edges.filter { it.toNodeId == nodeId }
        val identifyingFields = incomingEdges.filter { it.isIdentifying }.flatMap { it.fields }
        fun inheritedKeyParents() = identifyingFields.associateWith { it.unifiedField ?: it }

        val previousParents = inheritedKeyParents()
        val renamedEdges = updateEdgeConstraintNames(nodeId, incomingEdges, dto.edgeConstraintNames)
        val editedEdges = updateInheritedFields(node, incomingEdges, dto)
        val currentParents = inheritedKeyParents()

        node.name = normalizedName
        node.comment = dto.comment.normalizedComment()
        node.primaryKeyName = dto.primaryKeyName.normalizedConstraintName()

        val primaryKeyChange = if (previousParents.values.toSet() != currentParents.values.toSet()) {
            PrimaryKeyChange.STRUCTURAL
        } else {
            detectPrimaryKeyChange(model, node.nodeFields, dto.fields)
        }

        node.nodeFields.forEach { existingField ->
            val input = updateById[existingField.id]

            if (input != null) {
                val dataType = model.findDataType(input.typeId)
                val typeChanged = existingField.typeId != input.typeId

                existingField.apply {
                    name = input.name.trim()
                    typeId = dataType.id!!
                    type = dataType
                    isPrimaryKey = input.isPrimaryKey
                    isNullable = input.isNullable
                    position = input.position
                    comment = input.comment.normalizedComment()
                    checkName = input.checkName.normalizedConstraintName()
                }

                fieldDataTypeParameterService.syncParameters(
                    existingField, dataType, input.typeParameters, clearWhenAbsent = typeChanged,
                )
            }
        }

        node.nodeFields.removeAll { it.id !in updateById }

        node.nodeFields.addAll(
            toInsert.map { it.toEntityWithParameters(model, node) }
        )

        val cascade = if (primaryKeyChange == PrimaryKeyChange.STRUCTURAL) {
            edgeCascadeMutationService.collectCascadeEdgesAndSync(
                model, listOf(node),
                previousParents = findPreviousParents(previousParents, currentParents),
            )
        } else {
            CascadeChanges()
        }

        node.fieldsAwaitingInsert().forEach(entityManager::persist)

        val visuallyAffectedEdges = if (primaryKeyChange == PrimaryKeyChange.TYPE_ONLY) {
            cascadeService.edgesInCascadeScope(node)
        } else {
            cascade.updatedEdges
        }
        val updatedCascadeEdges = edgeWriteService.persistAndMapEdges(cascade.updatedEdges, cascade.parentChanges)

        val updatedEdges = (updatedCascadeEdges + (editedEdges + renamedEdges).distinct().map(DataModelEdgeDto::from))
            .distinctBy { it.edgeId }

        val cascadeNodeIds = visuallyAffectedEdges
            .map { it.toNodeId }
            .filter { it != node.id }

        val visuallyStaleNodeIds = (cascadeNodeIds + editedEdges.map { it.toNodeId }).distinct()

        return DataModelModificationDto(
            updatedNodes = (setOf(node) + cascade.updatedNodes).map(DataModelNodeDto::from),
            updatedEdges = updatedEdges,
            visuallyStaleNodeIds = visuallyStaleNodeIds,
        )
    }

    @Transactional
    override fun deleteNode(modelId: Long, nodeId: Long): DataModelModificationDto {
        val model = modelLoader.loadTree(modelId, DataModelAccess.WRITE)
        val node = model.findNode(nodeId)

        val nodeEdges = model.edges.filter { it.fromNodeId == nodeId || it.toNodeId == nodeId }
        val outgoingEdges = nodeEdges.filter { it.fromNodeId == nodeId }
        val cascadeStartNodes = outgoingEdges.filter { it.isIdentifying }.map { it.toNode }.distinct()
        val deletedEdgeIds = nodeEdges.map { it.id!! }
        val directlyAffectedNodeIds = outgoingEdges.map { it.toNodeId }

        model.edges.removeAll(nodeEdges)
        model.nodes.remove(node)
        model.removeNodesFromLoadedDiagrams(listOf(nodeId)).forEach(entityManager::remove)
        model.removeEdgesFromLoadedDiagrams(deletedEdgeIds).forEach(entityManager::remove)
        nodeEdges.forEach(entityManager::remove)
        nodeRepository.delete(node)

        val cascade = edgeCascadeMutationService.collectCascadeEdgesAndSync(
            model,
            fromNodes = cascadeStartNodes,
            removedEdges = nodeEdges,
        )
        val updatedEdges = edgeWriteService.persistAndMapEdges(cascade.updatedEdges, cascade.parentChanges)

        val visuallyStaleNodeIds = (directlyAffectedNodeIds + updatedEdges.map { it.toNodeId })
            .filter { it != nodeId }
            .distinct()

        return DataModelModificationDto(
            updatedEdges = updatedEdges,
            updatedNodes = cascade.updatedNodes.map(DataModelNodeDto::from),
            deletedNodeIds = listOf(nodeId),
            deletedEdgeIds = deletedEdgeIds,
            visuallyStaleNodeIds = visuallyStaleNodeIds,
        )
    }

    private fun findPreviousParents(
        before: Map<DataModelEdgeField, DataModelField>,
        after: Map<DataModelEdgeField, DataModelField>,
    ): Map<DataModelField, DataModelField> {
        val previousKeys = before.values.toSet()
        val currentKeys = after.values.toSet()

        val replacements = before.map { (member, previous) -> after.getValue(member) to previous }
            .filter { (current, previous) -> current !in previousKeys && previous !in currentKeys }
            .distinct()

        val previousCounts = replacements.groupingBy { it.second }.eachCount()
        val currentCounts = replacements.groupingBy { it.first }.eachCount()

        return replacements.filter { (current, previous) ->
            previousCounts.getValue(previous) == 1 && currentCounts.getValue(current) == 1
        }.toMap()
    }

    private fun updateEdgeConstraintNames(
        nodeId: Long,
        incomingEdges: List<DataModelEdge>,
        inputs: List<DataModelEdgeConstraintNamesDto>,
    ): List<DataModelEdge> {
        val edgesById = incomingEdges.associateBy { it.id!! }
        val inputsById = inputs.associateBy { it.edgeId }

        if (inputsById.size != inputs.size || !edgesById.keys.containsAll(inputsById.keys)) {
            throw DataModelNodeEdgeConstraintNamesInvalidException(nodeId)
        }

        return inputs.map { input ->
            edgesById.getValue(input.edgeId).apply { updateConstraintNames(input.foreignKeyName, input.uniqueName) }
        }
    }

    private fun updateInheritedFields(
        node: DataModelNode,
        incomingEdges: List<DataModelEdge>,
        dto: DataModelNodeDefinitionInputDto,
    ): List<DataModelEdge> {
        val nodeId = node.id!!
        val existingFieldsById = incomingEdges
            .flatMap { it.fields }
            .associateBy { it.id!! }
        val requestedFieldsById = dto.edgeFields.associateBy { it.fieldId }

        if (requestedFieldsById.size != dto.edgeFields.size ||
            !existingFieldsById.keys.containsAll(requestedFieldsById.keys)
        ) {
            throw DataModelNodeFieldEditRequestInvalidException(nodeId)
        }

        requestedFieldsById.forEach { (id, input) ->
            existingFieldsById.getValue(id).apply {
                name = input.name.trim()
                position = input.position
            }
        }

        dto.unifiedFields?.let { updateUnifiedFields(node, existingFieldsById, it) }
        validateNodeFieldNames(dto.fields.map { it.name }, existingFieldsById.values, node.unifiedFields)

        return incomingEdges.filter { edge -> edge.fields.any { it.id in requestedFieldsById } }
    }

    private fun updateUnifiedFields(
        node: DataModelNode,
        edgeFields: Map<Long, DataModelEdgeField>,
        inputs: List<DataModelUnifiedFieldInputDto>,
    ) {
        val nodeId = node.id!!
        val existingGroupsById = node.unifiedFields.associateBy { it.id!! }
        val retainedGroups = mutableSetOf<DataModelUnifiedField>()
        val assignedMemberIds = mutableSetOf<Long>()

        fun invalid(): Nothing = throw DataModelNodeFieldEditRequestInvalidException(nodeId)

        for ((fieldId, sourceNodeFieldId, name1, position, memberFieldIds) in inputs) {
            if (memberFieldIds.size < 2) invalid()
            val members = memberFieldIds.map { id ->
                val member = edgeFields[id] ?: invalid()
                if (!assignedMemberIds.add(id) || member.sourceNodeField.id != sourceNodeFieldId) invalid()
                member
            }

            val name = name1.trim()
            val group = fieldId?.let { existingGroupsById[it] ?: invalid() } ?: DataModelUnifiedField(
                nodeId = nodeId,
                node = node,
                name = name,
                position = position,
                sourceNodeField = members.first().sourceNodeField,
            )

            if (!retainedGroups.add(group) || group.sourceNodeField.id != sourceNodeFieldId) invalid()

            group.name = name
            group.position = position
            group.members.clear()
            group.members.addAll(members)

            members.forEach { it.unifiedField = group }
        }

        edgeFields.forEach { (id, field) ->
            if (id !in assignedMemberIds) {
                field.unifiedField = null
            }
        }
        node.unifiedFields.retainAll(retainedGroups)
        node.unifiedFields.addAll(retainedGroups)
    }

    private fun detectPrimaryKeyChange(
        model: DataModel,
        existingFields: Collection<DataModelNodeField>,
        requestedFields: Collection<DataModelFieldInputDto>,
    ): PrimaryKeyChange {
        val existingById = existingFields.associateBy { field -> field.id!! }

        val requestedById = requestedFields
            .asSequence()
            .filter { it.fieldId != null }
            .associateBy { it.fieldId!! }

        if (existingFields.any { it.isPrimaryKey && it.id !in requestedById }) {
            return PrimaryKeyChange.STRUCTURAL
        }

        if (requestedFields.any { it.fieldId == null && it.isPrimaryKey }) {
            return PrimaryKeyChange.STRUCTURAL
        }

        var typeOnlyChange = false

        for ((fieldId, existingField) in existingById) {
            val requestedField = requestedById[fieldId] ?: continue

            if (requestedField.isPrimaryKey != existingField.isPrimaryKey) {
                return PrimaryKeyChange.STRUCTURAL
            }

            if (existingField.isPrimaryKey && requestedField.typeId != existingField.typeId) {
                typeOnlyChange = true
            } else if (existingField.isPrimaryKey) {
                val requestedDataType = model.findDataType(requestedField.typeId)
                if (hasRequestedTypeParameterChange(existingField, requestedField, requestedDataType)) {
                    typeOnlyChange = true
                }
            }
        }

        return if (typeOnlyChange) PrimaryKeyChange.TYPE_ONLY else PrimaryKeyChange.NONE
    }

    private fun hasRequestedTypeParameterChange(
        existingField: DataModelNodeField,
        requestedField: DataModelFieldInputDto,
        requestedDataType: DataModelDataType,
    ): Boolean {
        val requestedParameters = requestedField.typeParameters ?: return false
        val existingValuesByName = existingField.typeParameters.associate { it.id.name.uppercase() to it.value }
        val requestedValuesByName = requestedParameters.associate { it.name.trim().uppercase() to it.value }

        return requestedDataType.parameters.any { parameter ->
            val key = parameter.id.name.uppercase()
            existingValuesByName[key] != requestedValuesByName[key]
        }
    }

    private fun DataModelFieldInputDto.toEntity(model: DataModel, node: DataModelNode): DataModelNodeField {
        val dataType = model.findDataType(typeId)

        if (isPrimaryKey && isNullable) {
            throw IllegalArgumentException("Primary key field cannot be nullable")
        }

        return DataModelNodeField(
            nodeId = node.id ?: 0,
            node = node,
            name = name.trim(),
            typeId = dataType.id!!,
            type = dataType,
            isPrimaryKey = isPrimaryKey,
            isNullable = isNullable,
            position = position,
            comment = comment.normalizedComment(),
            checkName = checkName.normalizedConstraintName(),
        )
    }

    private fun DataModelFieldInputDto.toEntityWithParameters(model: DataModel, node: DataModelNode): DataModelNodeField =
        toEntity(model, node).also {
            fieldDataTypeParameterService.syncParameters(
                it, it.type, typeParameters, clearWhenAbsent = true,
            )
        }
}
