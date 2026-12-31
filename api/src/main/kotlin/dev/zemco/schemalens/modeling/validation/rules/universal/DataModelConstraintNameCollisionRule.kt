package dev.zemco.schemalens.modeling.validation.rules.universal

import dev.zemco.schemalens.modeling.models.DataModelContext
import dev.zemco.schemalens.modeling.validation.DataModelIssue
import dev.zemco.schemalens.modeling.validation.DataModelValidationRule
import dev.zemco.schemalens.modeling.validation.DataModelIssueSeverity
import dev.zemco.schemalens.modeling.validation.DataModelValidationTarget
import org.springframework.stereotype.Component
import java.util.Locale

@Component
class DataModelConstraintNameCollisionRule : DataModelValidationRule {
    override val id = "constraint-name-collision"

    override fun supports(context: DataModelContext) = true

    override fun validate(target: DataModelValidationTarget): List<DataModelIssue> {
        data class ConstraintCandidate(
                val name: String,
                val type: String,
                val nodeId: Long?,
                val edgeId: Long? = null,
        )

        fun generatedName(value: String): String =
                value.trim()
                        .uppercase(Locale.ROOT)
                        .take(MAX_CONSTRAINT_NAME_LENGTH)

        val candidates = buildList {
            // Primárne kľúče: PK_<TABLE>
            target.nodes
                    .sortedBy { it.id }
                    .filter { node -> node.nodeFields.any { it.isPrimaryKey } }
                    .forEach { node ->
                        add(
                                ConstraintCandidate(
                                        name = generatedName("PK_${node.name}"),
                                        type = "PRIMARY_KEY",
                                        nodeId = node.id,
                                ),
                        )
                    }

            // Cudzie kľúče: FK_<SOURCE>_<TARGET>
            val targetNodeIds = target.nodes.mapNotNull { it.id }.toSet()

            target.model.edges
                    .asSequence()
                    .filter { it.toNodeId in targetNodeIds }
                    .sortedBy { it.id }
                    .forEach { edge ->
                        add(
                                ConstraintCandidate(
                                        name = generatedName(
                                                "FK_${edge.fromNode.name}_${edge.toNode.name}"
                                        ),
                                        type = "FOREIGN_KEY",
                                        nodeId = edge.toNodeId,
                                        edgeId = edge.id,
                                ),
                        )
                    }
        }

        val firstConstraintByName = mutableMapOf<String, ConstraintCandidate>()
        val issues = mutableListOf<DataModelIssue>()

        candidates.forEach { candidate ->
            val firstConstraint =
                    firstConstraintByName.putIfAbsent(candidate.name, candidate)

            if (firstConstraint != null) {
                issues += DataModelIssue(
                        ruleId = id,
                        severity = DataModelIssueSeverity.ERROR,
                        nodeId = candidate.nodeId,
                        edgeId = candidate.edgeId,
                        arguments = mapOf(
                                "constraintName" to candidate.name,
                                "constraintType" to candidate.type,
                                "conflictingConstraintType" to firstConstraint.type,
                        ),
                )
            }
        }

        return issues
    }

    private companion object {
        const val MAX_CONSTRAINT_NAME_LENGTH = 30
    }
}