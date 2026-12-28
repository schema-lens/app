package dev.zemco.schemalens.modeling.models

import dev.zemco.schemalens.ResourceNotFoundException
import dev.zemco.schemalens.auth.ResourceAccessDeniedException
import dev.zemco.schemalens.auth.User
import dev.zemco.schemalens.projects.Project
import dev.zemco.schemalens.projects.ProjectService
import dev.zemco.schemalens.projects.collaborators.ProjectCollaborationRole
import io.mockk.every
import io.mockk.mockk
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import java.util.UUID

class DataModelServiceImplTest {

    private val projectService = mockk<ProjectService>()
    private val modelLoader = mockk<DataModelLoader>()
    private val service = DataModelServiceImpl(
        repository = mockk(),
        nodeRepository = mockk(),
        dataTypeRepository = mockk(),
        defaultDataTypeRepository = mockk(),
        modelLoader = modelLoader,
        settingsService = mockk(),
        projectService = projectService,
    )

    private val owner = User(id = 1, username = "owner", password = "", email = "")
    private val editor = User(id = 2, username = "editor", password = "", email = "")

    @Test
    fun `when owner selects a project they contribute to, then model should be shared with it`() {
        val project = project(ProjectCollaborationRole.CONTRIBUTOR)
        val model = model()
        every { projectService.getSecuredProjectByUuid(project.uuid, owner) } returns project

        val dto = service.updateModel(MODEL_ID, DataModelInputDto("model", projectId = project.uuid), owner)

        assertEquals(project.id, model.projectId)
        assertEquals(DataModelProjectDto(project.uuid, project.name), dto.project)
        assertEquals("owner", dto.owner)
        assertEquals(DataModelRole.OWNER, dto.role)
    }

    @Test
    fun `when owner clears the project, then model should become private`() {
        val model = model(project(ProjectCollaborationRole.OWNER))
        val dto = service.updateModel(MODEL_ID, DataModelInputDto("model", projectId = null), owner)
        assertNull(model.projectId)
        assertNull(dto.project)
    }

    @Test
    fun `when owner only views the project, then sharing should be denied`() {
        val project = project(ProjectCollaborationRole.VIEWER)
        model()
        every { projectService.getSecuredProjectByUuid(project.uuid, owner) } returns project
        assertThrows<ResourceAccessDeniedException> {
            service.updateModel(MODEL_ID, DataModelInputDto("model", projectId = project.uuid), owner)
        }
    }

    @Test
    fun `when owner has no access to the project, then project should not be found`() {
        val uuid = UUID.randomUUID()
        model()
        every { projectService.getSecuredProjectByUuid(uuid, owner) } returns null
        assertThrows<ResourceNotFoundException> {
            service.updateModel(MODEL_ID, DataModelInputDto("model", projectId = uuid), owner)
        }
    }

    @Test
    fun `when editor renames the model, then project should stay and rename should succeed`() {
        val project = project(ProjectCollaborationRole.CONTRIBUTOR)
        val model = model(project)
        val dto = service.updateModel(MODEL_ID, DataModelInputDto("renamed", projectId = project.uuid), editor)
        assertEquals("renamed", model.name)
        assertEquals(DataModelRole.EDITOR, dto.role)
    }

    @Test
    fun `when editor changes the project, then it should be denied`() {
        model(project(ProjectCollaborationRole.CONTRIBUTOR))
        assertThrows<ResourceAccessDeniedException> {
            service.updateModel(MODEL_ID, DataModelInputDto("model", projectId = null), editor)
        }
    }

    private fun project(role: ProjectCollaborationRole) = Project(
        id = 9, name = "Shop", ownerId = 5, owner = mockk(), connectionInfo = mockk(), role = role,
    )

    private fun model(project: Project? = null) =
        DataModel(id = MODEL_ID, name = "model", ownerId = 1, owner = owner, projectId = project?.id, project = project)
            .also { every { modelLoader.load(MODEL_ID, DataModelAccess.WRITE) } returns it }

    private companion object {
        const val MODEL_ID = 3L
    }
}
