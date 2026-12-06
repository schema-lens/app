package dev.zemco.schemalens.modeling.edges

import dev.zemco.schemalens.modeling.models.DataModelModificationDto

interface DataModelEdgeService {
    fun createEdge(modelId: Long, dto: DataModelEdgeInputDto): DataModelModificationDto
    fun updateEdge(modelId: Long, edgeId: Long, dto: DataModelEdgeInputDto): DataModelModificationDto
    fun deleteEdge(modelId: Long, edgeId: Long): DataModelModificationDto
}
