package dev.zemco.schemalens.tables

import com.fasterxml.jackson.annotation.JsonSubTypes
import com.fasterxml.jackson.annotation.JsonTypeInfo
import dev.zemco.schemalens.meta.models.CheckConstraintMetadata
import dev.zemco.schemalens.meta.models.ColumnMetadata
import dev.zemco.schemalens.meta.models.ConstraintMetadata
import dev.zemco.schemalens.meta.models.ForeignKeyConstraintMetadata
import dev.zemco.schemalens.meta.models.IndexMetadata
import dev.zemco.schemalens.meta.models.PrimaryKeyConstraintMetadata
import dev.zemco.schemalens.meta.models.TableMetadata
import dev.zemco.schemalens.meta.models.UniqueConstraintMetadata

data class TableDto(
    val name: String,
    val columns: List<TableColumnDto>,
    val constraints: List<TableConstraintDto>,
    val indexes: List<TableIndexDto>,
) {
    companion object {
        fun from(table: TableMetadata): TableDto =
            TableDto(
                name = table.name,
                columns = table.columns.map { TableColumnDto.from(it) },
                constraints = table.constraints.map { TableConstraintDto.from(it) },
                indexes = table.indexes.map { TableIndexDto.from(it) },
            )
    }
}

data class TableColumnDto(
    val name: String,
    val position: Int,
    val type: String,
    val nullable: Boolean,
) {
    companion object {
        fun from(column: ColumnMetadata): TableColumnDto =
            TableColumnDto(
                name = column.name,
                position = column.position,
                type = column.type,
                nullable = column.nullable,
            )
    }
}

@JsonTypeInfo(
    use = JsonTypeInfo.Id.NAME,
    include = JsonTypeInfo.As.PROPERTY,
    property = "type"
)
@JsonSubTypes(value = [
    JsonSubTypes.Type(value = TableConstraintDto.PrimaryKey::class, name = "PRIMARY_KEY"),
    JsonSubTypes.Type(value = TableConstraintDto.ForeignKey::class, name = "FOREIGN_KEY"),
    JsonSubTypes.Type(value = TableConstraintDto.Unique::class, name = "UNIQUE"),
    JsonSubTypes.Type(value = TableConstraintDto.Check::class, name = "CHECK"),
])
sealed class TableConstraintDto {
    abstract val name: String
    abstract val columnNames: List<String>
    abstract val enabled: Boolean
    abstract val invalid: Boolean

    data class PrimaryKey(
        override val name: String,
        override val columnNames: List<String>,
        override val enabled: Boolean,
        override val invalid: Boolean,
    ) : TableConstraintDto()

    data class ForeignKey(
        override val name: String,
        override val columnNames: List<String>,
        override val enabled: Boolean,
        override val invalid: Boolean,
        val referencedConstraintName: String,
        val referencedTableName: String,
        val references: List<ColumnReference>,
    ) : TableConstraintDto() {
        data class ColumnReference(
            val columnName: String,
            val referencedColumnName: String,
        )
    }

    data class Unique(
        override val name: String,
        override val columnNames: List<String>,
        override val enabled: Boolean,
        override val invalid: Boolean,
    ) : TableConstraintDto()

    data class Check(
        override val name: String,
        override val columnNames: List<String>,
        override val enabled: Boolean,
        override val invalid: Boolean,
        val condition: String,
    ) : TableConstraintDto()

    companion object {
        fun from(constraint: ConstraintMetadata): TableConstraintDto = when (constraint) {
            is PrimaryKeyConstraintMetadata -> PrimaryKey(
                name = constraint.name,
                columnNames = constraint.columnNames,
                enabled = constraint.enabled,
                invalid = constraint.invalid,
            )

            is ForeignKeyConstraintMetadata -> ForeignKey(
                name = constraint.name,
                columnNames = constraint.columnNames,
                enabled = constraint.enabled,
                invalid = constraint.invalid,
                referencedConstraintName = constraint.referencedConstraintName,
                referencedTableName = constraint.referencedTableName,
                references = constraint.references.map {
                    ForeignKey.ColumnReference(
                        columnName = it.columnName,
                        referencedColumnName = it.referencedColumnName,
                    )
                },
            )

            is UniqueConstraintMetadata -> Unique(
                name = constraint.name,
                columnNames = constraint.columnNames,
                enabled = constraint.enabled,
                invalid = constraint.invalid,
            )

            is CheckConstraintMetadata -> Check(
                name = constraint.name,
                columnNames = constraint.columnNames,
                enabled = constraint.enabled,
                invalid = constraint.invalid,
                condition = constraint.condition,
            )
        }
    }
}

data class TableIndexDto(
    val name: String,
    val type: IndexMetadata.IndexType,
    val unique: Boolean,
    val compressed: Boolean,
    val logged: Boolean,
    val columns: List<Column>,
) {
    data class Column(
        val position: Int,
        val name: String,
        val expression: String?,
        val direction: IndexMetadata.IndexColumnDirection,
    )

    companion object {
        fun from(index: IndexMetadata): TableIndexDto =
            TableIndexDto(
                name = index.name,
                type = index.type,
                unique = index.unique,
                compressed = index.compressed,
                logged = index.logged,
                columns = index.columns.map {
                    Column(
                        position = it.position,
                        name = it.name,
                        expression = it.expression,
                        direction = it.direction,
                    )
                },
            )
    }
}
