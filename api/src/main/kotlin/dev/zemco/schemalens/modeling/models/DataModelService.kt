package dev.zemco.schemalens.modeling.models

import dev.zemco.schemalens.auth.User

interface DataModelService {
    fun getAllModels(userId: Long): List<DataModelDto>
    fun isModelOwnedBy(modelId: Long, userId: Long): Boolean
    fun createModel(dto: DataModelInputDto, user: User): DataModelDto
    fun updateModel(modelId: Long, dto: DataModelInputDto): DataModelDto
    fun deleteModel(modelId: Long)
    fun getModelDetails(modelId: Long): DataModelDetailsDto
}
