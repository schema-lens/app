package dev.zemco.schemalens.modeling.constraints

import jakarta.persistence.Column
import jakarta.persistence.Embeddable

@Embeddable
data class DataModelConstraintNamePatterns(
    @Column(name = "primary_key_name_pattern", nullable = false, length = 128)
    var primaryKey: String = "PK_{table}",

    @Column(name = "foreign_key_name_pattern", nullable = false, length = 128)
    var foreignKey: String = "FK_{table}_{referenced_table}",

    @Column(name = "unique_name_pattern", nullable = false, length = 128)
    var unique: String = "UQ_{table}_{referenced_table}",
)
