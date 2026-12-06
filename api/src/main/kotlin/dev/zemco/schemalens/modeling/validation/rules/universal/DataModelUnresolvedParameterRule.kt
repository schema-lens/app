package dev.zemco.schemalens.modeling.validation.rules.universal

import dev.zemco.schemalens.modeling.models.DataModelContext
import dev.zemco.schemalens.modeling.validation.DataModelIssue
import dev.zemco.schemalens.modeling.validation.DataModelValidationRule
import dev.zemco.schemalens.modeling.validation.DataModelValidationTarget
import org.springframework.stereotype.Component

@Component
class DataModelUnresolvedParameterRule : DataModelValidationRule {
    override val id = "unresolved-parameter"

    override fun supports(context: DataModelContext) = true
    override fun validate(target: DataModelValidationTarget): List<DataModelIssue> = emptyList()
}
