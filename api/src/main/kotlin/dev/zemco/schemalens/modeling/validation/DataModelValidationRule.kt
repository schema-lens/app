package dev.zemco.schemalens.modeling.validation

import dev.zemco.schemalens.modeling.models.DataModelContext

interface DataModelValidationRule {
    val id: String

    fun supports(context: DataModelContext): Boolean
    fun validate(target: DataModelValidationTarget): List<DataModelIssue>
}
