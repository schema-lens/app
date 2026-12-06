package dev.zemco.schemalens.modeling.validation.rules.oracle

import dev.zemco.schemalens.modeling.models.DataModelContext
import dev.zemco.schemalens.modeling.validation.DataModelIssue
import dev.zemco.schemalens.modeling.validation.DataModelValidationRule
import dev.zemco.schemalens.modeling.validation.DataModelValidationTarget
import org.springframework.stereotype.Component

@Component
class DataModelOracleDuplicateForeignKeyRule : DataModelValidationRule {
    override val id = "duplicate-foreign-key"

    override fun supports(context: DataModelContext) = context == DataModelContext.ORACLE
    override fun validate(target: DataModelValidationTarget): List<DataModelIssue> = emptyList()
}
