package dev.zemco.schemalens.modeling.validation.rules.universal

import dev.zemco.schemalens.modeling.models.DataModelContext
import dev.zemco.schemalens.modeling.validation.DataModelIssue
import dev.zemco.schemalens.modeling.validation.DataModelIssueSeverity
import dev.zemco.schemalens.modeling.validation.DataModelValidationRule
import dev.zemco.schemalens.modeling.validation.DataModelValidationTarget
import org.springframework.stereotype.Component

@Component
class DataModelUnresolvedParameterRule : DataModelValidationRule {
    override val id = "unresolved-parameter"

    override fun supports(context: DataModelContext) = true
    override fun validate(target: DataModelValidationTarget): List<DataModelIssue> =
            target.nodes.flatMap { node ->
                node.nodeFields.flatMap { field ->
                    field.type.parameters.mapNotNull { parameter ->
                        val value = field.typeParameters.firstOrNull {
                            it.id.name.equals(parameter.id.name, ignoreCase = true)
                        }?.value

                        if (value.isNullOrBlank()) {
                            DataModelIssue(
                                    ruleId = id,
                                    severity = DataModelIssueSeverity.ERROR,
                                    nodeId = node.id,
                                    fieldId = field.id,
                                    arguments = mapOf("parameterName" to parameter.id.name),
                            )
                        } else {
                            null
                        }
                    }
                }

            }
}
