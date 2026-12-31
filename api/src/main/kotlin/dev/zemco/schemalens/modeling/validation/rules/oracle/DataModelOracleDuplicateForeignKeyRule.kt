package dev.zemco.schemalens.modeling.validation.rules.oracle

import dev.zemco.schemalens.modeling.edges.DataModelEdge
import dev.zemco.schemalens.modeling.models.DataModelContext
import dev.zemco.schemalens.modeling.validation.DataModelIssue
import dev.zemco.schemalens.modeling.validation.DataModelIssueSeverity
import dev.zemco.schemalens.modeling.validation.DataModelValidationRule
import dev.zemco.schemalens.modeling.validation.DataModelValidationTarget
import org.springframework.stereotype.Component

@Component
class DataModelOracleDuplicateForeignKeyRule : DataModelValidationRule {
    override val id = "duplicate-foreign-key"

    override fun supports(context: DataModelContext) = context == DataModelContext.ORACLE

    override fun validate(target: DataModelValidationTarget): List<DataModelIssue> {
        val targetNodeIds = target.nodes.mapNotNull { it.id }.toSet()
        val seen = mutableSetOf<ForeignKeySignature>()
        val issues = mutableListOf<DataModelIssue>()

        target.model.edges
                .asSequence()
                .filter { it.toNodeId in targetNodeIds }
                .sortedBy { it.id }
                .forEach { edge ->
                    val signature = edge.toForeignKeySignature() ?: return@forEach

                    if (!seen.add(signature)) {
                        issues += DataModelIssue(
                                ruleId = id,
                                severity = DataModelIssueSeverity.ERROR,
                                nodeId = edge.toNodeId,
                                edgeId = edge.id,
                        )
                    }
                }

        return issues
    }

    private fun DataModelEdge.toForeignKeySignature(): ForeignKeySignature? {
        val mappings = fields
                .map { field ->
                    ForeignKeyColumnMapping(
                            referencedColumn = field.sourceNodeField.name.trim().uppercase(),
                            localColumn = field.name.trim().uppercase(),
                    )
                }
                .sortedWith(compareBy(ForeignKeyColumnMapping::referencedColumn, ForeignKeyColumnMapping::localColumn))

        if (mappings.isEmpty()) {
            return null
        }

        return ForeignKeySignature(
                sourceNodeId = fromNodeId,
                targetNodeId = toNodeId,
                mappings = mappings,
        )
    }

    private data class ForeignKeySignature(
            val sourceNodeId: Long,
            val targetNodeId: Long,
            val mappings: List<ForeignKeyColumnMapping>,
    )

    private data class ForeignKeyColumnMapping(
            val referencedColumn: String,
            val localColumn: String,
    )
}
