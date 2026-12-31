package dev.zemco.schemalens.modeling.validation.rules.universal

import dev.zemco.schemalens.modeling.models.DataModelContext
import dev.zemco.schemalens.modeling.validation.DataModelIssue
import dev.zemco.schemalens.modeling.validation.DataModelIssueSeverity
import dev.zemco.schemalens.modeling.validation.DataModelValidationRule
import dev.zemco.schemalens.modeling.validation.DataModelValidationTarget
import org.springframework.stereotype.Component

@Component
class DataModelMultiplePrimaryKeysRule : DataModelValidationRule {

    override val id = "multiple-primary-keys"

    override fun supports(context: DataModelContext) = true

    override fun validate(target: DataModelValidationTarget): List<DataModelIssue> {
        return target.nodes
                .mapNotNull { node ->
                    val primaryKeyFields = node.nodeFields.filter { it.isPrimaryKey }

                    if (primaryKeyFields.size > 1) {
                        DataModelIssue(
                                ruleId = id,
                                severity = DataModelIssueSeverity.ERROR,
                                nodeId = node.id,
                                arguments = mapOf(
                                        "nodeName" to node.name,
                                        "primaryKeyCount" to primaryKeyFields.size.toString()
                                )
                        )
                    } else {
                        null
                    }
                }
    }
}