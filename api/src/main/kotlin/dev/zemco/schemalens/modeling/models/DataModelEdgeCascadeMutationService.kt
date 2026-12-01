package dev.zemco.schemalens.modeling.models

import dev.zemco.schemalens.modeling.edges.DataModelEdge
import dev.zemco.schemalens.modeling.fields.DataModelEdgeField
import dev.zemco.schemalens.modeling.fields.DataModelField
import dev.zemco.schemalens.modeling.nodes.DataModelNode

interface DataModelEdgeCascadeMutationService {
    fun collectCascadeEdgesAndSync(
        model: DataModel,
        fromNodes: Collection<DataModelNode>,
        removedEdges: Collection<DataModelEdge> = emptyList(),
        previousParents: Map<DataModelField, DataModelField> = emptyMap(),
        newEdge: DataModelEdge? = null,
    ): CascadeChanges
}

data class CascadeChanges(
    val updatedEdges: List<DataModelEdge> = emptyList(),
    val updatedNodes: Set<DataModelNode> = emptySet(),
    val parentChanges: Map<DataModelEdgeField, DataModelField> = emptyMap(),
)
