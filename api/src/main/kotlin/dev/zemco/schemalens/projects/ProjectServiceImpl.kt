package dev.zemco.schemalens.projects

import dev.zemco.schemalens.auth.User
import dev.zemco.schemalens.projects.collaborators.mapToProjectCollaborationRole
import dev.zemco.schemalens.settings.SystemSettingsService
import dev.zemco.schemalens.settings.checkUserLimit
import org.springframework.stereotype.Service
import java.util.*

@Service
class ProjectServiceImpl(
    private val projectRepository: ProjectRepository,
    private val projectConnectionEncryptor: ProjectConnectionEncryptor,
    private val settingsService: SystemSettingsService,
) : ProjectService {

    override fun getProjects(): List<Project> =
        projectRepository.findAll().toList()

    override fun getProjectByUuid(uuid: UUID): Project? =
        projectRepository.findByUuid(uuid)

    override fun getSecuredProjects(user: User): List<Project> =
        projectRepository.findAllByOwnership(user.id!!).map { it.unwrapRole() }

    override fun getSecuredProjectByUuid(uuid: UUID, user: User): Project? =
        projectRepository.findByUuidAndOwnership(uuid, user.id!!)?.unwrapRole()

    override fun deleteProjectByUuid(uuid: UUID) =
        projectRepository.deleteByUuid(uuid)

    override fun createProject(project: Project): Project {
        checkUserLimit(project.owner, settingsService.getSettings().maxProjectsPerUser) {
            projectRepository.countByOwnerId(project.ownerId)
        }
        return saveProject(project)
    }

    override fun saveProject(project: Project): Project {
        if (project.connectionInfo.passwordChanged) {
            project.connectionInfo.password = projectConnectionEncryptor.encryptPassword(project.connectionInfo.password)
            project.connectionInfo.passwordChanged = false
        }
        return projectRepository.save(project)
    }

    private fun Pair<Project, String>.unwrapRole(): Project =
        first.also { it.role = second[0].mapToProjectCollaborationRole() }

}
