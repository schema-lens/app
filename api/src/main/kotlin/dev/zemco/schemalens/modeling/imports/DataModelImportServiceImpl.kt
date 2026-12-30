package dev.zemco.schemalens.modeling.imports

import dev.zemco.schemalens.ResourceNotFoundException
import dev.zemco.schemalens.auth.User
import dev.zemco.schemalens.meta.DatabaseMetadataService
import dev.zemco.schemalens.meta.getForConnection
import dev.zemco.schemalens.meta.models.TableRelationshipsMetadata
import dev.zemco.schemalens.meta.spi.PhysicalDataTypeParser
import dev.zemco.schemalens.modeling.edges.DataModelEdgeInputDto
import dev.zemco.schemalens.modeling.edges.DataModelEdgeService
import dev.zemco.schemalens.modeling.fields.DataModelEdgeField
import dev.zemco.schemalens.modeling.fields.DataModelEdgeFieldEditDto
import dev.zemco.schemalens.modeling.fields.DataModelField
import dev.zemco.schemalens.modeling.fields.DataModelFieldDataTypeParameterInputDto
import dev.zemco.schemalens.modeling.fields.DataModelFieldInputDto
import dev.zemco.schemalens.modeling.fields.DataModelNodeField
import dev.zemco.schemalens.modeling.fields.DataModelUnifiedFieldInputDto
import dev.zemco.schemalens.modeling.models.DataModel
import dev.zemco.schemalens.modeling.models.DataModelAccess
import dev.zemco.schemalens.modeling.models.DataModelEnabledContextsDto
import dev.zemco.schemalens.modeling.models.DataModelInputDto
import dev.zemco.schemalens.modeling.models.DataModelLoader
import dev.zemco.schemalens.modeling.models.DataModelService
import dev.zemco.schemalens.modeling.nodes.DataModelNodeDefinitionInputDto
import dev.zemco.schemalens.modeling.nodes.DataModelNodeService
import dev.zemco.schemalens.modeling.types.defaults.DataModelDefaultDataType
import dev.zemco.schemalens.modeling.types.defaults.DataModelDefaultDataTypeRepository
import dev.zemco.schemalens.projects.Project
import dev.zemco.schemalens.tables.TableService
import jakarta.persistence.EntityManagerFactory
import org.hibernate.engine.spi.SessionImplementor
import org.springframework.orm.jpa.EntityManagerFactoryUtils
import org.springframework.stereotype.Service
import org.springframework.transaction.support.TransactionTemplate

@Service
class DataModelImportServiceImpl(
    private val tableService: TableService,
    private val databaseMetadataService: DatabaseMetadataService,
    private val modelLoader: DataModelLoader,
    private val dataModelService: DataModelService,
    private val defaultDataTypeRepository: DataModelDefaultDataTypeRepository,
    private val planner: DataModelImportPlanner,
    private val typeService: DataModelImportTypeService,
    private val nodeService: DataModelNodeService,
    private val edgeService: DataModelEdgeService,
    private val transactionTemplate: TransactionTemplate,
    private val entityManagerFactory: EntityManagerFactory,
) : DataModelImportService {

    override fun getRelatedTables(project: Project, dto: DataModelImportTablesInputDto): List<DataModelImportTableDto> =
        readMetadata(project, dto.tableNames, tableService::getRelationshipsOfTables).tables
            .sortedBy { it.name }
            .map { DataModelImportTableDto(tableName = it.name) }

    override fun previewImport(project: Project, dto: DataModelImportTablesInputDto): DataModelImportPreviewDto {
        val metadata = readMetadata(project, dto.tableNames, tableService::getDeclaredRelationshipsOfTables)
        val structure = planner.analyze(metadata)
        val candidates = defaultDataTypeRepository.findAllWithDetailsBy().map { it.toCandidate() }

        return DataModelImportPreviewDto(
            tables = metadata.tables.sortedBy { it.name }.map { table ->
                DataModelImportTableDto(tableName = table.name)
            },
            physicalTypes = typeService.describePhysicalTypes(candidates, structure, parserFor(project)),
            dataTypes = candidates
                .sortedBy { it.name.uppercase() }
                .map { DataModelImportDataTypeDto(typeId = it.typeId, name = it.name, physicalType = it.physical) },
            warnings = structure.warnings,
        )
    }

    override fun importModel(project: Project, dto: DataModelImportInputDto, user: User): DataModelImportResultDto {
        val metadata = readMetadata(project, dto.tableNames, tableService::getDeclaredRelationshipsOfTables)
        return transactionTemplate.execute { createImportedModel(project, dto, user, metadata) }
    }

    private fun createImportedModel(
        project: Project,
        dto: DataModelImportInputDto,
        user: User,
        metadata: TableRelationshipsMetadata,
    ): DataModelImportResultDto {
        val defaultTypes = defaultDataTypeRepository.findAllWithDetailsBy()

        val modelId = dataModelService.createModel(
            DataModelInputDto(name = dto.name.trim(), enabledContexts = DataModelEnabledContextsDto(oracleEnabled = true)),
            user,
        ).id!!
        val model = modelLoader.loadTree(modelId, DataModelAccess.WRITE)

        val structure = planner.analyze(metadata)
        val decisions = dto.typeDecisions.map { it.toModelDecision(model, defaultTypes) }
        val types = typeService.resolveTypes(model, structure, decisions, parserFor(project))
        val nodeIds = createNodes(modelId, structure, types)
        createEdges(modelId, structure, nodeIds)

        return DataModelImportResultDto(modelId = modelId, createdNodeIds = nodeIds.values.toList())
    }

    private fun readMetadata(
        project: Project,
        tableNames: List<String>,
        read: (Project, List<String>) -> TableRelationshipsMetadata?,
    ): TableRelationshipsMetadata {
        val distinctNames = tableNames.map { it.trim() }.distinct()

        releaseConnection()
        return read(project, distinctNames)
            ?: throw ResourceNotFoundException.withIdentifier("Tables", "names", distinctNames.joinToString(", "))
    }

    // the connection which loaded the project would be held until the end of the request, however slow the project database is
    private fun releaseConnection() {
        EntityManagerFactoryUtils.getTransactionalEntityManager(entityManagerFactory)
            ?.unwrap(SessionImplementor::class.java)
            ?.jdbcCoordinator?.logicalConnection?.manualDisconnect()
    }

    private fun parserFor(project: Project): PhysicalDataTypeParser =
        databaseMetadataService.getForConnection<PhysicalDataTypeParser>(project.connectionInfo)

    private fun DataModelDefaultDataType.toCandidate(): DataModelImportCandidateType =
        DataModelImportCandidateType(
            typeId = id!!,
            name = name,
            physical = oracle?.physical,
            parameterNames = parameters.map { it.id.name },
        )

    private fun DataModelImportTypeDecisionDto.toModelDecision(
        model: DataModel,
        defaultTypes: List<DataModelDefaultDataType>,
    ): DataModelImportTypeDecisionDto {
        if (action != DataModelImportTypeAction.EXISTING || typeId == null) {
            return this
        }

        val defaultName = defaultTypes.firstOrNull { it.id == typeId }?.name
        val modelType = defaultName?.let { name -> model.dataTypes.firstOrNull { it.name.equals(name, ignoreCase = true) } }
            ?: throw DataModelImportTypeDecisionInvalidException(physicalType, "data type '$typeId' does not exist")

        return copy(typeId = modelType.id)
    }

    private fun createNodes(
        modelId: Long,
        structure: DataModelImportStructure,
        types: Map<String, DataModelImportResolvedType>,
    ): Map<String, Long> {
        val nodeIds = linkedMapOf<String, Long>()

        for (table in structure.tables) {
            val fields = table.directColumns.map { column ->
                val type = types.getValue(column.type)
                val isPrimaryKey = column.name in table.primaryKeyColumnNames

                DataModelFieldInputDto(
                    name = table.fieldNames.getValue(column.name),
                    typeId = type.typeId,
                    isPrimaryKey = isPrimaryKey,
                    isNullable = column.nullable && !isPrimaryKey,
                    position = column.position.toShort(),
                    typeParameters = type.parameters,
                )
            }

            val node = nodeService.createNode(modelId, DataModelNodeDefinitionInputDto(name = table.nodeName, fields = fields))
            nodeIds[table.tableName] = node.nodeId
        }

        return nodeIds
    }

    private fun createEdges(modelId: Long, structure: DataModelImportStructure, nodeIds: Map<String, Long>) {
        val tablesByName = structure.tables.associateBy { it.tableName }

        for (identifying in listOf(true, false)) {
            for (table in structure.tables) {
                val incomingEdges = structure.edges.filter { it.childTableName == table.tableName && it.isIdentifying == identifying }

                if (incomingEdges.isEmpty()) {
                    continue
                }

                val createdEdges = incomingEdges.associateWith { createEdge(modelId, it, nodeIds) }
                alignInheritedFields(modelId, table, createdEdges, tablesByName, nodeIds)
            }
        }
    }

    private fun createEdge(modelId: Long, edge: DataModelImportEdge, nodeIds: Map<String, Long>): Long {
        val model = modelLoader.loadTree(modelId, DataModelAccess.WRITE)
        val existingEdgeIds = model.edges.mapTo(mutableSetOf()) { it.id }

        edgeService.createEdge(
            modelId,
            DataModelEdgeInputDto(
                fromNodeId = nodeIds.getValue(edge.parentTableName),
                toNodeId = nodeIds.getValue(edge.childTableName),
                type = edge.type,
                isMandatory = edge.isMandatory,
                isIdentifying = edge.isIdentifying,
            ),
        )

        return model.edges.single { it.id !in existingEdgeIds }.id!!
    }

    private fun alignInheritedFields(
        modelId: Long,
        table: DataModelImportTable,
        createdEdges: Map<DataModelImportEdge, Long>,
        tablesByName: Map<String, DataModelImportTable>,
        nodeIds: Map<String, Long>,
    ) {
        val model = modelLoader.loadTree(modelId, DataModelAccess.WRITE)
        val node = model.findNode(nodeIds.getValue(table.tableName))
        val fieldsById = model.allFieldsById()
        val membersByColumn = linkedMapOf<String, MutableList<DataModelEdgeField>>()

        for ((importEdge, edgeId) in createdEdges) {
            val parentTable = tablesByName.getValue(importEdge.parentTableName)
            val parentColumnsByFieldName = parentTable.fieldNames.entries.associate { (column, field) -> field.importNameKey() to column }
            val childColumnsByParentColumn = importEdge.references.associate { it.parentColumnName to it.childColumnName }

            for (edgeField in model.findEdge(edgeId).fields) {
                val parentField = fieldsById.getValue(requireNotNull(edgeField.storedParentFieldId))
                val parentColumn = parentColumnsByFieldName.getValue(parentField.name.importNameKey())
                val childColumn = childColumnsByParentColumn.getValue(parentColumn)

                membersByColumn.getOrPut(childColumn) { mutableListOf() }.add(edgeField)
            }
        }

        val editedFields = membersByColumn.values.flatten().toSet()
        val reservedFieldNames = table.fieldNames.values.mapTo(mutableSetOf()) { it.importNameKey() }
        model.edges
            .filter { it.toNodeId == node.id }
            .flatMap { it.fields }
            .filter { it !in editedFields }
            .mapTo(reservedFieldNames) { it.name.importNameKey() }

        val edgeFieldEdits = membersByColumn.flatMap { (column, members) ->
            val fieldName = table.fieldNames.getValue(column)
            val position = table.column(column).position.toShort()

            members.mapIndexed { index, member ->
                DataModelEdgeFieldEditDto(
                    fieldId = member.id!!,
                    name = if (index == 0) fieldName else fitIdentifier(fieldName, reservedFieldNames),
                    position = position,
                )
            }
        }

        val newUnifiedFields = membersByColumn
            .filterValues { it.size > 1 }
            .map { (column, members) ->
                DataModelUnifiedFieldInputDto(
                    sourceNodeFieldId = members.first().sourceNodeField.id!!,
                    name = table.fieldNames.getValue(column),
                    position = table.column(column).position.toShort(),
                    memberFieldIds = members.map { it.id!! },
                )
            }

        // a given list of unified fields replaces the current one, so the existing ones have to be kept in it
        val unifiedFields = if (newUnifiedFields.isEmpty()) null else node.unifiedFields.map { existing ->
            DataModelUnifiedFieldInputDto(
                fieldId = existing.id,
                sourceNodeFieldId = existing.sourceNodeField.id!!,
                name = existing.name,
                position = existing.position,
                memberFieldIds = existing.members.map { it.id!! },
            )
        } + newUnifiedFields

        nodeService.updateNodeDefinition(
            modelId,
            node.id!!,
            DataModelNodeDefinitionInputDto(
                name = node.name,
                comment = node.comment,
                fields = node.nodeFields.sortedBy { it.position }.map { it.toInputDto() },
                edgeFields = edgeFieldEdits,
                unifiedFields = unifiedFields,
            ),
        )
    }

    private fun DataModel.allFieldsById(): Map<Long, DataModelField> =
        (nodes.flatMap { it.nodeFields + it.unifiedFields } + edges.flatMap { it.fields })
            .associateBy { it.id!! }

    private fun DataModelNodeField.toInputDto(): DataModelFieldInputDto =
        DataModelFieldInputDto(
            fieldId = id,
            name = name,
            typeId = typeId,
            isPrimaryKey = isPrimaryKey,
            isNullable = isNullable,
            position = position,
            typeParameters = typeParameters.map { DataModelFieldDataTypeParameterInputDto(name = it.id.name, value = it.value) },
            comment = comment,
        )
}
