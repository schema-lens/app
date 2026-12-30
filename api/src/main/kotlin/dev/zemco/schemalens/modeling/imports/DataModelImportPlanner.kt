package dev.zemco.schemalens.modeling.imports

import dev.zemco.schemalens.meta.models.PrimaryKeyConstraintMetadata
import dev.zemco.schemalens.meta.models.RelationshipMetadata
import dev.zemco.schemalens.meta.models.TableMetadata
import dev.zemco.schemalens.meta.models.TableRelationshipsMetadata
import dev.zemco.schemalens.modeling.edges.DataModelEdgeType
import org.springframework.stereotype.Component

@Component
class DataModelImportPlanner {

    fun analyze(metadata: TableRelationshipsMetadata): DataModelImportStructure {
        val warnings = mutableListOf<DataModelImportWarningDto>()
        val reservedNodeNames = mutableSetOf<String>()
        val importableTables = metadata.tables.sortedBy { it.name }

        val tablesByName = importableTables.associateBy { it.name }
        val primaryKeys = importableTables.associate { it.name to it.primaryKeyColumnNames() }
        val nodeNames = importableTables.associate { it.name to assignNodeName(it, reservedNodeNames, warnings) }
        val fieldNames = importableTables.associate { it.name to assignFieldNames(it, warnings) }

        val candidates = metadata.relationships
            .filter { it.childName in tablesByName }
            .sortedWith(compareBy({ it.childName }, { it.parentName }, { it.references.joinToString { ref -> ref.childColumnName } }))
            .mapNotNull { toCandidateEdge(it, tablesByName, primaryKeys, warnings) }

        val identifyingEdges = acceptAcyclicIdentifyingEdges(candidates.filter { it.isIdentifying }, warnings)
        val tableOrder = orderByIdentifyingEdges(importableTables.map { it.name }, identifyingEdges)

        val acceptedEdges = mutableListOf<DataModelImportEdge>()

        for (tableName in tableOrder) {
            acceptNonConflictingEdges(identifyingEdges.filter { it.childTableName == tableName }, acceptedEdges, warnings)
        }

        for (tableName in tableOrder) {
            val incomingEdges = candidates.filter { !it.isIdentifying && it.childTableName == tableName }
            acceptNonConflictingEdges(incomingEdges, acceptedEdges, warnings)
        }

        for ((tableName, incomingEdges) in acceptedEdges.groupBy { it.childTableName }) {
            warnAboutChangedColumns(incomingEdges, tablesByName.getValue(tableName), tablesByName, acceptedEdges, warnings)
        }

        val edges = acceptedEdges.map { edge -> relaxMandatorySelfRelationship(edge, warnings) }
        val coveredColumns = edges.groupBy({ it.childTableName }, { it.references.map { ref -> ref.childColumnName } })
            .mapValues { (_, columns) -> columns.flatten().toSet() }

        val tables = tableOrder.map { tableName ->
            val table = tablesByName.getValue(tableName)
            val covered = coveredColumns[tableName].orEmpty()
            val columns = table.columns.sortedBy { it.position }

            DataModelImportTable(
                tableName = tableName,
                nodeName = nodeNames.getValue(tableName),
                columns = columns,
                primaryKeyColumnNames = primaryKeys.getValue(tableName),
                fieldNames = fieldNames.getValue(tableName),
                directColumns = columns.filter { it.name !in covered },
            )
        }

        return DataModelImportStructure(
            tables = tables,
            edges = edges,
            warnings = warnings,
        )
    }

    private fun assignNodeName(
        table: TableMetadata,
        reservedNodeNames: MutableSet<String>,
        warnings: MutableList<DataModelImportWarningDto>,
    ): String =
        fitIdentifier(table.name, reservedNodeNames).also { name ->
            if (name != table.name) {
                warnings += DataModelImportWarningDto(
                    DataModelImportWarningCode.NAME_SHORTENED,
                    tableName = table.name,
                    subject = table.name,
                    detail = name,
                )
            }
        }

    private fun assignFieldNames(table: TableMetadata, warnings: MutableList<DataModelImportWarningDto>): Map<String, String> {
        val reservedFieldNames = mutableSetOf<String>()

        return table.columns.sortedBy { it.position }.associate { column ->
            val name = fitIdentifier(column.name, reservedFieldNames)

            if (name != column.name) {
                warnings += DataModelImportWarningDto(
                    DataModelImportWarningCode.NAME_SHORTENED,
                    tableName = table.name,
                    subject = column.name,
                    detail = name,
                )
            }

            column.name to name
        }
    }

    private fun toCandidateEdge(
        relationship: RelationshipMetadata,
        tablesByName: Map<String, TableMetadata>,
        primaryKeys: Map<String, Set<String>>,
        warnings: MutableList<DataModelImportWarningDto>,
    ): DataModelImportEdge? {
        fun reject(code: DataModelImportWarningCode): DataModelImportEdge? {
            warnings += DataModelImportWarningDto(
                code,
                tableName = relationship.childName,
                subject = relationship.parentName,
                detail = relationship.references.joinToString(", ") { it.childColumnName },
            )
            return null
        }

        if (relationship.parentName !in tablesByName) {
            return reject(DataModelImportWarningCode.RELATIONSHIP_OUTSIDE_SELECTION)
        }

        val parentPrimaryKey = primaryKeys.getValue(relationship.parentName)
        val referencedColumns = relationship.references.map { it.parentColumnName }

        if (parentPrimaryKey.isEmpty() ||
            referencedColumns.size != parentPrimaryKey.size ||
            referencedColumns.toSet() != parentPrimaryKey
        ) {
            return reject(DataModelImportWarningCode.RELATIONSHIP_NOT_PRIMARY_KEY)
        }

        val childPrimaryKey = primaryKeys.getValue(relationship.childName)
        val childColumns = relationship.references.map { it.childColumnName }.toSet()
        val isIdentifying = childPrimaryKey.containsAll(childColumns)

        if (!isIdentifying && childColumns.any { it in childPrimaryKey }) {
            return reject(DataModelImportWarningCode.RELATIONSHIP_PARTIAL_PRIMARY_KEY)
        }

        return DataModelImportEdge(
            parentTableName = relationship.parentName,
            childTableName = relationship.childName,
            references = relationship.references,
            type = if (relationship.unique) DataModelEdgeType.ONE_TO_ONE else DataModelEdgeType.ONE_TO_MANY,
            isMandatory = relationship.mandatory,
            isIdentifying = isIdentifying,
        )
    }

    private fun acceptAcyclicIdentifyingEdges(
        edges: List<DataModelImportEdge>,
        warnings: MutableList<DataModelImportWarningDto>,
    ): List<DataModelImportEdge> {
        val accepted = mutableListOf<DataModelImportEdge>()

        for (edge in edges) {
            if (edge.parentTableName == edge.childTableName || reaches(accepted, edge.childTableName, edge.parentTableName)) {
                warnings += edge.warning(DataModelImportWarningCode.RELATIONSHIP_IDENTIFYING_CYCLE)
                continue
            }

            accepted += edge
        }

        return accepted
    }

    private fun reaches(edges: List<DataModelImportEdge>, fromTableName: String, toTableName: String): Boolean {
        val visited = mutableSetOf<String>()
        val pending = ArrayDeque(listOf(fromTableName))

        while (pending.isNotEmpty()) {
            val current = pending.removeFirst()

            if (current == toTableName) {
                return true
            }

            if (visited.add(current)) {
                edges.filter { it.parentTableName == current }.forEach { pending.addLast(it.childTableName) }
            }
        }

        return false
    }

    private fun orderByIdentifyingEdges(tableNames: List<String>, edges: List<DataModelImportEdge>): List<String> {
        val remainingParents = tableNames.associateWith { tableName ->
            edges.filter { it.childTableName == tableName }.mapTo(mutableSetOf()) { it.parentTableName }
        }
        val ordered = mutableListOf<String>()
        val pending = tableNames.toMutableList()

        while (pending.isNotEmpty()) {
            val next = pending.first { tableName -> remainingParents.getValue(tableName).all { it in ordered } }
            pending.remove(next)
            ordered += next
        }

        return ordered
    }

    private fun acceptNonConflictingEdges(
        incomingEdges: List<DataModelImportEdge>,
        acceptedEdges: MutableList<DataModelImportEdge>,
        warnings: MutableList<DataModelImportWarningDto>,
    ) {
        val sourcesByColumn = mutableMapOf<String, ColumnSource>()

        for (edge in incomingEdges) {
            val sources = edge.references.associate { reference ->
                reference.childColumnName to sourceOf(edge.parentTableName, reference.parentColumnName, acceptedEdges)
            }
            val conflicting = sources.any { (column, source) -> sourcesByColumn[column]?.let { it != source } ?: false }

            if (conflicting) {
                warnings += edge.warning(DataModelImportWarningCode.RELATIONSHIP_OVERLAPPING_COLUMNS)
                continue
            }

            sourcesByColumn.putAll(sources)
            acceptedEdges += edge
        }
    }

    private fun sourceOf(tableName: String, columnName: String, acceptedEdges: List<DataModelImportEdge>): ColumnSource {
        val inheritingEdge = acceptedEdges.firstOrNull { edge ->
            edge.isIdentifying && edge.childTableName == tableName && edge.references.any { it.childColumnName == columnName }
        } ?: return ColumnSource(tableName, columnName)

        val parentColumnName = inheritingEdge.references.first { it.childColumnName == columnName }.parentColumnName
        return sourceOf(inheritingEdge.parentTableName, parentColumnName, acceptedEdges)
    }

    private fun warnAboutChangedColumns(
        incomingEdges: List<DataModelImportEdge>,
        table: TableMetadata,
        tablesByName: Map<String, TableMetadata>,
        acceptedEdges: List<DataModelImportEdge>,
        warnings: MutableList<DataModelImportWarningDto>,
    ) {
        val relaxedColumnNames = mutableListOf<String>()

        for (column in table.columns.sortedBy { it.position }) {
            val inheritingEdges = incomingEdges.filter { edge -> edge.references.any { it.childColumnName == column.name } }
            val edge = inheritingEdges.firstOrNull() ?: continue

            val parentColumnName = edge.references.first { it.childColumnName == column.name }.parentColumnName
            val source = sourceOf(edge.parentTableName, parentColumnName, acceptedEdges)
            val sourceType = tablesByName.getValue(source.tableName).columns.first { it.name == source.columnName }.type

            if (sourceType != column.type) {
                warnings += DataModelImportWarningDto(
                    DataModelImportWarningCode.COLUMN_TYPE_CHANGED,
                    tableName = table.name,
                    subject = column.name,
                    detail = sourceType,
                )
            }

            if (!column.nullable && inheritingEdges.none { it.isMandatory }) {
                relaxedColumnNames += column.name
            }
        }

        if (relaxedColumnNames.isNotEmpty()) {
            warnings += DataModelImportWarningDto(
                DataModelImportWarningCode.COLUMN_NULLABILITY_CHANGED,
                tableName = table.name,
                detail = relaxedColumnNames.joinToString(", "),
            )
        }
    }

    private fun relaxMandatorySelfRelationship(
        edge: DataModelImportEdge,
        warnings: MutableList<DataModelImportWarningDto>,
    ): DataModelImportEdge {
        if (edge.parentTableName != edge.childTableName || !edge.isMandatory) {
            return edge
        }

        warnings += edge.warning(DataModelImportWarningCode.RELATIONSHIP_SELF_MANDATORY)
        return edge.copy(isMandatory = false)
    }

    private fun DataModelImportEdge.warning(code: DataModelImportWarningCode): DataModelImportWarningDto =
        DataModelImportWarningDto(
            code,
            tableName = childTableName,
            subject = parentTableName,
            detail = references.joinToString(", ") { it.childColumnName },
        )

    private fun TableMetadata.primaryKeyColumnNames(): Set<String> =
        constraints.filterIsInstance<PrimaryKeyConstraintMetadata>().firstOrNull()?.columnNames?.toSet().orEmpty()

    private data class ColumnSource(val tableName: String, val columnName: String)
}
