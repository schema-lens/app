package dev.zemco.schemalens.modeling.validation.rules.universal

import dev.zemco.schemalens.modeling.models.DataModelContext
import dev.zemco.schemalens.modeling.validation.DataModelIssue
import dev.zemco.schemalens.modeling.validation.DataModelIssueSeverity
import dev.zemco.schemalens.modeling.validation.DataModelValidationRule
import dev.zemco.schemalens.modeling.validation.DataModelValidationTarget
import org.springframework.stereotype.Component

@Component
class DataModelMissingPrimaryKeyRule : DataModelValidationRule {

    override val id = "missing-primary-key"

    override fun supports(context: DataModelContext) = true

    override fun validate(target: DataModelValidationTarget): List<DataModelIssue> {
        return target.nodes
                .filter { node -> node.nodeFields.none { it.isPrimaryKey } }
                .map { node ->
                    DataModelIssue(
                            ruleId = id,
                            severity = DataModelIssueSeverity.WARNING,
                            nodeId = node.id,
                            arguments = mapOf(
                                    "nodeName" to node.name
                            )
                    )
                }
    }
}