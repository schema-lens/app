package dev.zemco.schemalens.modeling.models

import dev.zemco.schemalens.modeling.edges.DataModelEdge
import dev.zemco.schemalens.modeling.fields.DataModelEdgeField
import dev.zemco.schemalens.modeling.fields.DataModelField
import dev.zemco.schemalens.modeling.nodes.DataModelNode
import org.springframework.stereotype.Service

@Service
class DataModelEdgeCascadeMutationServiceImpl(
    private val cascadeService: DataModelCascadeService,
) : DataModelEdgeCascadeMutationService {

    override fun collectCascadeEdgesAndSync(
        model: DataModel,
        fromNodes: Collection<DataModelNode>,
        removedEdges: Collection<DataModelEdge>,
        previousParents: Map<DataModelField, DataModelField>,
        newEdge: DataModelEdge?,
    ): CascadeChanges {
        val updatedEdges = mutableSetOf<DataModelEdge>()
        val updatedNodes = mutableSetOf<DataModelNode>()
        val newFields = mutableListOf<DataModelEdgeField>()
        val parentChanges = mutableMapOf<DataModelEdgeField, DataModelField>()

        val pendingNodes = fromNodes.toMutableSet()
        val previousParentsByField = previousParents.toMutableMap()
        val identifyingEdgesByTarget by lazy { model.edges.filter { it.isIdentifying }.groupBy { it.toNodeId } }

        fun removeMembers(removedFields: Collection<DataModelEdgeField>) {
            for ((group, members) in removedFields.groupBy { it.unifiedField }) {
                if (group == null || !group.members.removeAll(members.toSet())) {
                    continue
                }

                updatedNodes.add(group.node)
                if (group.members.size >= 2) {
                    continue
                }

                val remainingMember = group.members.singleOrNull()
                remainingMember?.unifiedField = null

                group.members.clear()
                group.node.unifiedFields.remove(group)

                val remainingKey = remainingMember?.takeIf { member ->
                    identifyingEdgesByTarget[group.nodeId].orEmpty().any { member in it.fields }
                }

                if (remainingKey != null) {
                    previousParentsByField[remainingKey] = group
                    pendingNodes.add(group.node)
                }
            }
        }

        if (newEdge != null) {
            val edges = listOf(newEdge)
            val fields = cascadeService.reconcileReferencedFields(model, edges, parentChanges)
            cascadeService.assignNewFieldNames(model, edges, fields, parentChanges)
            updatedEdges.add(newEdge)
        }

        removeMembers(removedEdges.filter { it.toNode in model.nodes }.flatMap { it.fields })

        while (pendingNodes.isNotEmpty()) {
            val edges = cascadeService.edgesInCascadeScope(pendingNodes)
            pendingNodes.clear()

            val unifiedMembersByEdge = edges.associateWith { edge -> edge.fields.filter { it.unifiedField != null } }
            newFields.addAll(cascadeService.reconcileReferencedFields(model, edges, parentChanges, previousParentsByField))
            updatedEdges.addAll(edges)

            removeMembers(unifiedMembersByEdge.flatMap { (edge, members) -> members.filter { it !in edge.fields } })
        }

        cascadeService.assignNewFieldNames(model, updatedEdges, newFields, parentChanges)
        return CascadeChanges(updatedEdges.toList(), updatedNodes, parentChanges)
    }
}
