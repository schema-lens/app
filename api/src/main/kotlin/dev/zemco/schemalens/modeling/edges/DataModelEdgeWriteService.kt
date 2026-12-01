package dev.zemco.schemalens.modeling.edges

import dev.zemco.schemalens.modeling.fields.DataModelEdgeField
import dev.zemco.schemalens.modeling.fields.DataModelField

interface DataModelEdgeWriteService {
    fun persistAndMapEdges(
        edges: List<DataModelEdge>,
        parentChanges: Map<DataModelEdgeField, DataModelField>,
    ): List<DataModelEdgeDto>
}
