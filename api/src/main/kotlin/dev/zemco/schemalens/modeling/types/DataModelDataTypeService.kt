package dev.zemco.schemalens.modeling.types


interface DataModelDataTypeService {
    fun createDataType(modelId: Long, dto: DataModelDataTypeInputDto): DataModelDataTypeDto
    fun updateDataType(modelId: Long, typeId: Long, dto: DataModelDataTypeInputDto): DataModelDataTypeDto
    fun deleteDataType(modelId: Long, typeId: Long)
}

