package dev.zemco.schemalens.modeling.types

import dev.zemco.schemalens.modeling.models.DataModelAccess
import dev.zemco.schemalens.modeling.models.DataModelLoader
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class DataModelDataTypeServiceImpl(
    private val modelLoader: DataModelLoader,
    private val dataTypeRepository: DataModelDataTypeRepository,
    private val oracleService: DataModelDataTypeOracleService,
    private val parameterService: DataModelDataTypeParameterService,
) : DataModelDataTypeService {

    @Transactional
    override fun createDataType(modelId: Long, dto: DataModelDataTypeInputDto): DataModelDataTypeDto {
        val model = modelLoader.loadTree(modelId, DataModelAccess.WRITE)
        val normalizedName = dto.name.trim()

        if (model.findDataTypeByNameOrNull(normalizedName) != null) {
            throw DataTypeExistsException(normalizedName)
        }

        val dataType = dataTypeRepository.save(DataModelDataType(
            modelId = modelId,
            model = model,
            name = normalizedName,
        ))
        model.dataTypes.add(dataType)

        return dataType.syncAndMap(dto)
    }

    @Transactional
    override fun updateDataType(modelId: Long, typeId: Long, dto: DataModelDataTypeInputDto): DataModelDataTypeDto {
        val model = modelLoader.loadTree(modelId, DataModelAccess.WRITE)
        val normalizedName = dto.name.trim()
        val dataType = model.findDataType(typeId)
        val existingType = model.findDataTypeByNameOrNull(normalizedName)

        if (existingType != null && existingType.id != dataType.id) {
            throw DataTypeExistsException(normalizedName)
        }

        dataType.name = normalizedName

        return dataType.syncAndMap(dto)
    }

    @Transactional
    override fun deleteDataType(modelId: Long, typeId: Long) {
        val model = modelLoader.loadTree(modelId, DataModelAccess.WRITE)
        val dataType = model.findDataType(typeId)

        if (model.nodes.any { node -> node.nodeFields.any { it.typeId == typeId } }) {
            throw DataTypeInUseException(typeId)
        }

        model.dataTypes.remove(dataType)
        dataTypeRepository.delete(dataType)
    }

    private fun DataModelDataType.syncAndMap(dto: DataModelDataTypeInputDto): DataModelDataTypeDto {
        parameterService.syncParameters(this, dto.parameters)
        oracleService.syncOracle(this, dto.mappings)

        return DataModelDataTypeDto.from(this)
    }
}
