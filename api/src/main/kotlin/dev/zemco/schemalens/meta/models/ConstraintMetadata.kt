package dev.zemco.schemalens.meta.models

sealed class ConstraintMetadata {
    abstract val name: String
    abstract val columnNames: List<String>
    abstract val enabled: Boolean
    abstract val invalid: Boolean
}

data class PrimaryKeyConstraintMetadata(
    override val name: String,
    override val columnNames: List<String>,
    override val enabled: Boolean,
    override val invalid: Boolean,
): ConstraintMetadata()

data class ForeignKeyConstraintMetadata(
    override val name: String,
    override val enabled: Boolean,
    override val invalid: Boolean,
    val referencedConstraintName: String,
    val referencedTableName: String,
    val references: List<ColumnReference>,
): ConstraintMetadata() {
    override val columnNames: List<String>
        get() = references.map { it.columnName }

    data class ColumnReference(
        val columnName: String,
        val referencedColumnName: String,
    )
}

data class UniqueConstraintMetadata(
    override val name: String,
    override val columnNames: List<String>,
    override val enabled: Boolean,
    override val invalid: Boolean,
): ConstraintMetadata()

data class CheckConstraintMetadata(
    override val name: String,
    override val columnNames: List<String>,
    override val enabled: Boolean,
    override val invalid: Boolean,
    val condition: String,
): ConstraintMetadata()
