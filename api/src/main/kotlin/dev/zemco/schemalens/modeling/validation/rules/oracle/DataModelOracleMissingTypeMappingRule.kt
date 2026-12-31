package dev.zemco.schemalens.modeling.validation.rules.oracle

import dev.zemco.schemalens.modeling.models.DataModelContext
import dev.zemco.schemalens.modeling.validation.DataModelIssue
import dev.zemco.schemalens.modeling.validation.DataModelIssueSeverity
import dev.zemco.schemalens.modeling.validation.DataModelValidationRule
import dev.zemco.schemalens.modeling.validation.DataModelValidationTarget
import org.springframework.stereotype.Component

@Component
class DataModelOracleMissingTypeMappingRule : DataModelValidationRule {
    override val id = "missing-type-mapping"

    override fun supports(context: DataModelContext) = context == DataModelContext.ORACLE

    override fun validate(target: DataModelValidationTarget): List<DataModelIssue> =
            target.nodes.flatMap { node ->
                node.nodeFields
                        .filter { field -> field.type.oracle == null }
                        .map { field ->
                            DataModelIssue(
                                    ruleId = id,
                                    severity = DataModelIssueSeverity.ERROR,
                                    nodeId = node.id,
                                    fieldId = field.id,
                            )
                        }
            }
}
