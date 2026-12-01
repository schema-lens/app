package dev.zemco.schemalens.modeling.models

import dev.zemco.schemalens.modeling.edges.DataModelEdge
import dev.zemco.schemalens.modeling.fields.DataModelEdgeField
import dev.zemco.schemalens.modeling.fields.DataModelField
import dev.zemco.schemalens.modeling.nodes.DataModelNode

interface DataModelCascadeService {
    fun edgesInCascadeScope(startNode: DataModelNode): List<DataModelEdge>
    fun edgesInCascadeScope(startNodes: Collection<DataModelNode>): List<DataModelEdge>

    fun reconcileReferencedFields(
        model: DataModel,
        edges: List<DataModelEdge>,
        parentChanges: MutableMap<DataModelEdgeField, DataModelField>,
        previousParents: Map<DataModelField, DataModelField> = emptyMap(),
    ): List<DataModelEdgeField>

    fun assignNewFieldNames(
        model: DataModel,
        edges: Collection<DataModelEdge>,
        newFields: List<DataModelEdgeField>,
        parentChanges: Map<DataModelEdgeField, DataModelField>,
    )

    fun checkNoIdentifyingCycle(model: DataModel, fromNodeId: Long, toNodeId: Long, excludeEdgeId: Long?)
}
