package dev.zemco.schemalens.modeling.imports

import dev.zemco.schemalens.meta.models.ColumnMetadata
import dev.zemco.schemalens.meta.models.RelationshipMetadata
import dev.zemco.schemalens.modeling.edges.DataModelEdgeType

data class DataModelImportStructure(
    val tables: List<DataModelImportTable>,
    val edges: List<DataModelImportEdge>,
    val warnings: List<DataModelImportWarningDto>,
) {
    fun directColumns(): List<ColumnMetadata> =
        tables.flatMap { it.directColumns }
}

data class DataModelImportTable(
    val tableName: String,
    val nodeName: String,
    val columns: List<ColumnMetadata>,
    val primaryKeyColumnNames: Set<String>,
    val fieldNames: Map<String, String>,
    val directColumns: List<ColumnMetadata>,
) {
    fun column(columnName: String): ColumnMetadata =
        columns.first { it.name == columnName }
}

data class DataModelImportEdge(
    val parentTableName: String,
    val childTableName: String,
    val references: List<RelationshipMetadata.ColumnReference>,
    val type: DataModelEdgeType,
    val isMandatory: Boolean,
    val isIdentifying: Boolean,
)
