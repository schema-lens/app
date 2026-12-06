package dev.zemco.schemalens.modeling.validation

import com.fasterxml.jackson.annotation.JsonValue
import dev.zemco.schemalens.modeling.models.DataModel
import dev.zemco.schemalens.modeling.models.DataModelContext
import dev.zemco.schemalens.modeling.nodes.DataModelNode

enum class DataModelIssueSeverity(private val apiValue: String) {
    WARNING("warning"),
    ERROR("error");

    @JsonValue
    fun toApiValue(): String = apiValue
}

data class DataModelIssue(
    val ruleId: String,
    val severity: DataModelIssueSeverity,
    val nodeId: Long? = null,
    val fieldId: Long? = null,
    val edgeId: Long? = null,
    val arguments: Map<String, String> = emptyMap(),
)

data class DataModelValidationResult(
    val issues: List<DataModelIssue>,
) {
    fun hasErrors(): Boolean = issues.any { it.severity == DataModelIssueSeverity.ERROR }
}

data class DataModelValidationOptions(
    val enabledRuleIds: Set<String>,
)

data class DataModelValidationTarget(
    val model: DataModel,
    val context: DataModelContext,
    val nodes: Collection<DataModelNode> = model.nodes,
)
