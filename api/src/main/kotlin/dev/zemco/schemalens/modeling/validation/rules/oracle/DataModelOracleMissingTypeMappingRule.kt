package dev.zemco.schemalens.modeling.validation.rules.oracle

import dev.zemco.schemalens.modeling.models.DataModelContext
import dev.zemco.schemalens.modeling.validation.DataModelIssue
import dev.zemco.schemalens.modeling.validation.DataModelValidationRule
import dev.zemco.schemalens.modeling.validation.DataModelValidationTarget
import org.springframework.stereotype.Component

@Component
class DataModelOracleMissingTypeMappingRule : DataModelValidationRule {
    override val id = "missing-type-mapping"

    override fun supports(context: DataModelContext) = context == DataModelContext.ORACLE
    override fun validate(target: DataModelValidationTarget): List<DataModelIssue> = emptyList()
}
