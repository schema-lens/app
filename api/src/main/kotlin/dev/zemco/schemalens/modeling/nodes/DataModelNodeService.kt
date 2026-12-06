package dev.zemco.schemalens.modeling.nodes

import dev.zemco.schemalens.modeling.models.DataModelModificationDto

interface DataModelNodeService {
    fun createNode(modelId: Long, dto: DataModelNodeDefinitionInputDto): DataModelNodeDto
    fun updateNodeDefinition(modelId: Long, nodeId: Long, dto: DataModelNodeDefinitionInputDto): DataModelModificationDto
    fun deleteNode(modelId: Long, nodeId: Long): DataModelModificationDto
}
