package dev.zemco.schemalens.modeling.models

import dev.zemco.schemalens.auth.User

interface DataModelService {
    fun getAllModels(userId: Long): List<DataModelDto>
    fun getRole(modelId: Long, userId: Long): DataModelRole?
    fun createModel(dto: DataModelInputDto, user: User): DataModelDto
    fun updateModel(modelId: Long, dto: DataModelInputDto, user: User): DataModelDto
    fun deleteModel(modelId: Long)
    fun getModelDetails(modelId: Long): DataModelDetailsDto
}
