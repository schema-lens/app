package dev.zemco.schemalens.tables

import dev.zemco.schemalens.meta.models.RelationshipMetadata
import dev.zemco.schemalens.meta.models.TableRelationshipsMetadata

data class TableRelationshipsDto(
    val tables: List<TableDto>,
    val relationships: List<TableRelationshipDto>,
) {
    companion object {
        fun from(metadata: TableRelationshipsMetadata): TableRelationshipsDto =
            TableRelationshipsDto(
                tables = metadata.tables.map { TableDto.from(it) },
                relationships = metadata.relationships.map { TableRelationshipDto.from(it) },
            )
    }
}

data class TableRelationshipDto(
    val parentName: String,
    val childName: String,
    val references: List<ColumnReference>,
    val identifying: Boolean,
    val mandatory: Boolean,
    val unique: Boolean,
) {
    data class ColumnReference(
        val parentColumnName: String,
        val childColumnName: String,
    )

    companion object {
        fun from(relationship: RelationshipMetadata): TableRelationshipDto =
            TableRelationshipDto(
                parentName = relationship.parentName,
                childName = relationship.childName,
                references = relationship.references.map {
                    ColumnReference(
                        parentColumnName = it.parentColumnName,
                        childColumnName = it.childColumnName,
                    )
                },
                identifying = relationship.identifying,
                mandatory = relationship.mandatory,
                unique = relationship.unique,
            )
    }
}
