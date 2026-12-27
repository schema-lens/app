package dev.zemco.schemalens.modeling.models

import dev.zemco.schemalens.auth.User
import dev.zemco.schemalens.modeling.nodes.DataModelNodeRepository
import dev.zemco.schemalens.modeling.types.DataModelDataType
import dev.zemco.schemalens.modeling.types.DataModelDataTypeOracle
import dev.zemco.schemalens.modeling.types.DataModelDataTypeParameter
import dev.zemco.schemalens.modeling.types.DataModelDataTypeRepository
import dev.zemco.schemalens.modeling.types.defaults.DataModelDefaultDataTypeRepository
import dev.zemco.schemalens.settings.SystemSettingsService
import dev.zemco.schemalens.settings.checkUserLimit
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Isolation
import org.springframework.transaction.annotation.Transactional

@Service
class DataModelServiceImpl(
    private val repository: DataModelRepository,
    private val nodeRepository: DataModelNodeRepository,
    private val dataTypeRepository: DataModelDataTypeRepository,
    private val defaultDataTypeRepository: DataModelDefaultDataTypeRepository,
    private val modelLoader: DataModelLoader,
    private val settingsService: SystemSettingsService,
) : DataModelService {

    override fun getAllModels(userId: Long): List<DataModelDto> =
        repository.findAllByOwnerId(userId).map { DataModelDto.from(it) }

    override fun isModelOwnedBy(modelId: Long, userId: Long): Boolean =
        repository.existsByIdAndOwnerId(modelId, userId)

    @Transactional
    override fun createModel(dto: DataModelInputDto, user: User): DataModelDto {
        val settings = settingsService.getSettings()
        checkUserLimit(user, settings.maxModelsPerUser) {
            repository.countByOwnerId(user.id!!)
        }

        val entity = DataModel(
            name = dto.name,
            ownerId = user.id!!,
            enabledContexts = dto.enabledContexts.toEntity(),
            constraintNamePatterns = dto.constraintNamePatterns?.toEntity() ?: settings.constraintNamePatterns.copy(),
            owner = user,
        )
        val saved = repository.save(entity)
        createDefaultDataTypes(saved)
        return DataModelDto.from(saved)
    }

    private fun createDefaultDataTypes(model: DataModel) {
        defaultDataTypeRepository.findAllWithDetailsBy().forEach { default ->
            val dataType = DataModelDataType(
                modelId = model.id!!,
                model = model,
                name = default.name,
            )

            dataType.parameters.addAll(default.parameters.map { parameter ->
                DataModelDataTypeParameter(
                    id = DataModelDataTypeParameter.Id(name = parameter.id.name),
                    dataType = dataType,
                )
            })

            dataType.oracle = default.oracle?.let { mapping ->
                DataModelDataTypeOracle(
                    dataType = dataType,
                    physical = mapping.physical,
                    checkConstraint = mapping.checkConstraint,
                    checkConstraintNamePattern = mapping.checkConstraintNamePattern,
                )
            }

            model.dataTypes.add(dataTypeRepository.save(dataType))
        }
    }

    @Transactional
    override fun updateModel(modelId: Long, dto: DataModelInputDto): DataModelDto {
        val model = modelLoader.load(modelId, DataModelAccess.WRITE).apply {
            name = dto.name
            enabledContexts = dto.enabledContexts.toEntity()
            dto.constraintNamePatterns?.let { constraintNamePatterns = it.toEntity() }
        }

        return DataModelDto.from(model)
    }

    @Transactional
    override fun deleteModel(modelId: Long) {
        modelLoader.load(modelId, DataModelAccess.WRITE)
        nodeRepository.bulkDeleteByModelId(modelId)
        dataTypeRepository.bulkDeleteByModelId(modelId)
        repository.bulkDeleteById(modelId)
    }

    @Transactional(readOnly = true, isolation = Isolation.SERIALIZABLE)
    override fun getModelDetails(modelId: Long): DataModelDetailsDto =
        DataModelDetailsDto.from(modelLoader.loadTree(modelId, DataModelAccess.READ))
}
