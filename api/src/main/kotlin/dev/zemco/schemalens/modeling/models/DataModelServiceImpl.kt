package dev.zemco.schemalens.modeling.models

import dev.zemco.schemalens.ResourceNotFoundException
import dev.zemco.schemalens.auth.ResourceAccessDeniedException
import dev.zemco.schemalens.auth.User
import dev.zemco.schemalens.modeling.nodes.DataModelNodeRepository
import dev.zemco.schemalens.modeling.types.DataModelDataType
import dev.zemco.schemalens.modeling.types.DataModelDataTypeOracle
import dev.zemco.schemalens.modeling.types.DataModelDataTypeParameter
import dev.zemco.schemalens.modeling.types.DataModelDataTypeRepository
import dev.zemco.schemalens.modeling.types.defaults.DataModelDefaultDataTypeRepository
import dev.zemco.schemalens.projects.Project
import dev.zemco.schemalens.projects.ProjectService
import dev.zemco.schemalens.projects.collaborators.ProjectCollaborationRole
import dev.zemco.schemalens.settings.SystemSettingsService
import dev.zemco.schemalens.settings.checkUserLimit
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Isolation
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class DataModelServiceImpl(
    private val repository: DataModelRepository,
    private val nodeRepository: DataModelNodeRepository,
    private val dataTypeRepository: DataModelDataTypeRepository,
    private val defaultDataTypeRepository: DataModelDefaultDataTypeRepository,
    private val modelLoader: DataModelLoader,
    private val settingsService: SystemSettingsService,
    private val projectService: ProjectService,
) : DataModelService {

    override fun getAllModels(userId: Long): List<DataModelDto> =
        repository.findAllAccessibleBy(userId).mapNotNull { entry ->
            DataModelRole.resolve(userId, entry.ownerId, entry.projectOwnerId, entry.collaborationRole)
                ?.let { role -> DataModelDto.from(entry, role) }
        }

    override fun getRole(modelId: Long, userId: Long): DataModelRole? =
        repository.findAccessInfo(modelId, userId)?.let {
            DataModelRole.resolve(userId, it.ownerId, it.projectOwnerId, it.collaborationRole)
        }

    @Transactional
    override fun createModel(dto: DataModelInputDto, user: User): DataModelDto {
        checkUserLimit(user, settingsService.getSettings().maxModelsPerUser) {
            repository.countByOwnerId(user.id!!)
        }

        val entity = DataModel(
            name = dto.name,
            ownerId = user.id!!,
            enabledContexts = dto.enabledContexts.toEntity(),
            owner = user,
        )
        entity.shareWith(dto.projectId?.let { findShareableProject(it, user) })
        val saved = repository.save(entity)
        createDefaultDataTypes(saved)
        return DataModelDto.from(saved, DataModelRole.OWNER)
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
                )
            }

            model.dataTypes.add(dataTypeRepository.save(dataType))
        }
    }

    @Transactional
    override fun updateModel(modelId: Long, dto: DataModelInputDto, user: User): DataModelDto {
        val model = modelLoader.load(modelId, DataModelAccess.WRITE).apply {
            name = dto.name
            enabledContexts = dto.enabledContexts.toEntity()
        }

        val isOwner = model.ownerId == user.id

        if (dto.projectId != model.project?.uuid) {
            if (!isOwner) {
                throw ResourceAccessDeniedException()
            }
            model.shareWith(dto.projectId?.let { findShareableProject(it, user) })
        }

        return DataModelDto.from(model, if (isOwner) DataModelRole.OWNER else DataModelRole.EDITOR)
    }

    private fun findShareableProject(projectId: UUID, user: User): Project {
        val project = projectService.getSecuredProjectByUuid(projectId, user)
            ?: throw ResourceNotFoundException.withIdentifier("Project", "UUID", projectId)

        if (project.role!! > ProjectCollaborationRole.CONTRIBUTOR) {
            throw ResourceAccessDeniedException()
        }

        return project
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
