package dev.zemco.schemalens.modeling.edges

import dev.zemco.schemalens.modeling.constraints.normalizedConstraintName
import dev.zemco.schemalens.modeling.diagrams.removeEdgesFromLoadedDiagrams
import dev.zemco.schemalens.modeling.fields.DataModelEdgeReferencedFieldsImmutableException
import dev.zemco.schemalens.modeling.fields.validateNodeFieldNames
import dev.zemco.schemalens.modeling.models.CascadeChanges
import dev.zemco.schemalens.modeling.models.DataModelAccess
import dev.zemco.schemalens.modeling.models.DataModelCascadeService
import dev.zemco.schemalens.modeling.models.DataModelEdgeCascadeMutationService
import dev.zemco.schemalens.modeling.models.DataModelLoader
import dev.zemco.schemalens.modeling.models.DataModelModificationDto
import dev.zemco.schemalens.modeling.nodes.DataModelNodeDto
import dev.zemco.schemalens.modeling.models.normalizedComment
import jakarta.persistence.EntityManager
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class DataModelEdgeServiceImpl(
    private val modelLoader: DataModelLoader,
    private val cascadeService: DataModelCascadeService,
    private val edgeRepository: DataModelEdgeRepository,
    private val edgeCascadeMutationService: DataModelEdgeCascadeMutationService,
    private val edgeWriteService: DataModelEdgeWriteService,
    private val entityManager: EntityManager,
) : DataModelEdgeService {

    @Transactional
    override fun createEdge(modelId: Long, dto: DataModelEdgeInputDto): DataModelModificationDto {
        val model = modelLoader.loadTree(modelId, DataModelAccess.WRITE)
        val fromNode = model.findNode(dto.fromNodeId)
        val toNode = model.findNode(dto.toNodeId)

        checkMandatorySelfRelationship(dto.fromNodeId, dto.toNodeId, dto.isMandatory)
        if (dto.isIdentifying) {
            cascadeService.checkNoIdentifyingCycle(model, fromNode.id!!, toNode.id!!, excludeEdgeId = null)
        }

        val edge = DataModelEdge(
            modelId = model.id!!,
            model = model,
            fromNodeId = fromNode.id!!,
            fromNode = fromNode,
            toNodeId = toNode.id!!,
            toNode = toNode,
            type = dto.type,
            isMandatory = dto.isMandatory,
            isIdentifying = dto.isIdentifying,
            comment = dto.comment.normalizedComment(),
            foreignKeyName = dto.foreignKeyName.normalizedConstraintName(),
            uniqueName = dto.normalizedUniqueName(),
        )

        val saved = edgeRepository.save(edge)
        model.edges.add(saved)

        val cascade = edgeCascadeMutationService.collectCascadeEdgesAndSync(
            model,
            fromNodes = if (saved.isIdentifying) listOf(saved.toNode) else emptyList(),
            newEdge = saved,
        )
        return persistUpdatedEdges(saved, cascade)
    }

    @Transactional
    override fun updateEdge(modelId: Long, edgeId: Long, dto: DataModelEdgeInputDto): DataModelModificationDto {
        val model = modelLoader.loadTree(modelId, DataModelAccess.WRITE)
        val edge = model.findEdge(edgeId)
        checkMandatorySelfRelationship(edge.fromNodeId, edge.toNodeId, dto.isMandatory)
        val wasIdentifying = edge.isIdentifying

        val requestedFields = dto.fields.orEmpty()
        val existingFieldsById = edge.fields.associateBy { it.id!! }
        val requestedFieldsById = requestedFields.associateBy { it.fieldId }

        if (requestedFieldsById.size != requestedFields.size || existingFieldsById.keys != requestedFieldsById.keys) {
            throw DataModelEdgeReferencedFieldsImmutableException(edgeId)
        }

        if (dto.isIdentifying && !wasIdentifying) {
            cascadeService.checkNoIdentifyingCycle(model, edge.fromNodeId, edge.toNodeId, excludeEdgeId = edge.id)
        }

        for ((id, field) in requestedFieldsById) {
            val existingField = existingFieldsById.getValue(id)
            if (existingField.sourceNodeField.id != field.sourceNodeFieldId ||
                existingField.storedParentFieldId != field.parentFieldId
            ) {
                throw DataModelEdgeReferencedFieldsImmutableException(edgeId)
            }
            existingField.name = field.name.trim()
            existingField.position = field.position
        }

        edge.type = dto.type
        edge.isMandatory = dto.isMandatory
        edge.isIdentifying = dto.isIdentifying
        edge.comment = dto.comment.normalizedComment()
        edge.foreignKeyName = dto.foreignKeyName.normalizedConstraintName()
        edge.uniqueName = dto.normalizedUniqueName()

        validateNodeFieldNames(
            edge.toNode.nodeFields.map { it.name },
            model.edges.filter { it.toNodeId == edge.toNodeId }.flatMap { it.fields },
            edge.toNode.unifiedFields,
        )

        val cascade = if (wasIdentifying != edge.isIdentifying) {
            edgeCascadeMutationService.collectCascadeEdgesAndSync(model, listOf(edge.toNode))
        } else {
            CascadeChanges()
        }
        return persistUpdatedEdges(edge, cascade)
    }

    @Transactional
    override fun deleteEdge(modelId: Long, edgeId: Long): DataModelModificationDto {
        val model = modelLoader.loadTree(modelId, DataModelAccess.WRITE)
        val edge = model.findEdge(edgeId)
        val deletedEdgeId = edge.id!!
        val wasIdentifying = edge.isIdentifying
        val toNodeId = edge.toNodeId

        model.edges.removeIf { it.id == deletedEdgeId }
        model.removeEdgesFromLoadedDiagrams(listOf(deletedEdgeId)).forEach(entityManager::remove)
        edgeRepository.delete(edge)

        val cascade = edgeCascadeMutationService.collectCascadeEdgesAndSync(
            model,
            fromNodes = if (wasIdentifying) listOf(edge.toNode) else emptyList(),
            removedEdges = listOf(edge),
        )
        val updatedEdges = edgeWriteService.persistAndMapEdges(cascade.updatedEdges, cascade.parentChanges)
        val visuallyStaleNodeIds = (listOf(toNodeId) + updatedEdges.map { it.toNodeId }).distinct()

        return DataModelModificationDto(
            updatedEdges = updatedEdges,
            updatedNodes = cascade.updatedNodes.map(DataModelNodeDto::from),
            deletedEdgeIds = listOf(deletedEdgeId),
            visuallyStaleNodeIds = visuallyStaleNodeIds,
        )
    }

    private fun DataModelEdgeInputDto.normalizedUniqueName(): String? =
        uniqueName.normalizedConstraintName().takeIf { type == DataModelEdgeType.ONE_TO_ONE }

    private fun checkMandatorySelfRelationship(fromNodeId: Long, toNodeId: Long, isMandatory: Boolean) {
        if (isMandatory && fromNodeId == toNodeId) {
            throw DataModelEdgeMandatorySelfRelationshipException()
        }
    }

    private fun persistUpdatedEdges(edge: DataModelEdge, cascade: CascadeChanges): DataModelModificationDto {
        val edgesToPersist = (listOf(edge) + cascade.updatedEdges).distinctBy { it.id }
        val updatedEdges = edgeWriteService.persistAndMapEdges(edgesToPersist, cascade.parentChanges)
        val visuallyStaleNodeIds = updatedEdges.map { it.toNodeId }.distinct()

        return DataModelModificationDto(
            updatedNodes = cascade.updatedNodes.map(DataModelNodeDto::from),
            updatedEdges = updatedEdges,
            visuallyStaleNodeIds = visuallyStaleNodeIds,
        )
    }
}
