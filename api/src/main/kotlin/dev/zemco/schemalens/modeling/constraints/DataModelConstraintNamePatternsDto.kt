package dev.zemco.schemalens.modeling.constraints

import dev.zemco.schemalens.validation.OnCreate
import dev.zemco.schemalens.validation.OnUpdate
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Size
import jakarta.validation.groups.Default

private const val NAME_PATTERN_MAX_LENGTH = 128
private const val TABLE_PATTERN = """(?![\d_$#])(?=.*\{table})([\w$#]|\{table})+"""
private const val RELATIONSHIP_PATTERN = """(?![\d_$#])(?=.*\{table})([\w$#]|\{(referenced_)?table})+"""

data class DataModelConstraintNamePatternsDto(
    @field:Size(max = NAME_PATTERN_MAX_LENGTH, groups = [Default::class, OnCreate::class, OnUpdate::class])
    @field:Pattern(regexp = TABLE_PATTERN, groups = [Default::class, OnCreate::class, OnUpdate::class])
    val primaryKey: String,

    @field:Size(max = NAME_PATTERN_MAX_LENGTH, groups = [Default::class, OnCreate::class, OnUpdate::class])
    @field:Pattern(regexp = RELATIONSHIP_PATTERN, groups = [Default::class, OnCreate::class, OnUpdate::class])
    val foreignKey: String,

    @field:Size(max = NAME_PATTERN_MAX_LENGTH, groups = [Default::class, OnCreate::class, OnUpdate::class])
    @field:Pattern(regexp = RELATIONSHIP_PATTERN, groups = [Default::class, OnCreate::class, OnUpdate::class])
    val unique: String,
) {
    companion object {
        fun from(patterns: DataModelConstraintNamePatterns): DataModelConstraintNamePatternsDto =
            DataModelConstraintNamePatternsDto(
                primaryKey = patterns.primaryKey,
                foreignKey = patterns.foreignKey,
                unique = patterns.unique,
            )
    }

    fun toEntity(): DataModelConstraintNamePatterns =
        DataModelConstraintNamePatterns(
            primaryKey = primaryKey,
            foreignKey = foreignKey,
            unique = unique,
        )
}
