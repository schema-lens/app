package dev.zemco.schemalens.modeling.validation.rules.universal

import dev.zemco.schemalens.modeling.models.DataModelContext
import dev.zemco.schemalens.modeling.validation.DataModelIssue
import dev.zemco.schemalens.modeling.validation.DataModelIssueSeverity
import dev.zemco.schemalens.modeling.validation.DataModelValidationRule
import dev.zemco.schemalens.modeling.validation.DataModelValidationTarget
import org.springframework.stereotype.Component

@Component
class DataModelEmptyNodeRule : DataModelValidationRule {
    override val id = "empty-node"

    override fun supports(context: DataModelContext) = true
    override fun validate(target: DataModelValidationTarget): List<DataModelIssue> {
        val targetNodeIds = target.nodes.mapNotNull { it.id }.toSet()
        val incomingEdgeFieldsByNodeId = target.model.edges
                .filter { edge -> edge.toNodeId in targetNodeIds }
                .flatMap { edge -> edge.fields }
                .groupBy { field -> field.nodeId }

        return target.nodes
                .filter { node ->
                    node.nodeFields.isEmpty() &&
                            node.unifiedFields.isEmpty() &&
                            incomingEdgeFieldsByNodeId[node.id].isNullOrEmpty()
                }
                .map { node ->
                    DataModelIssue(
                            ruleId = id,
                            severity = DataModelIssueSeverity.ERROR,
                            nodeId = node.id,
                    )
                }
    }
}
