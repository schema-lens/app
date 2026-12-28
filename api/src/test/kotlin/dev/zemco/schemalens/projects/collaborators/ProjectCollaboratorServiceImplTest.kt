package dev.zemco.schemalens.projects.collaborators

import dev.zemco.schemalens.modeling.models.DataModelRepository
import io.mockk.mockk
import io.mockk.verify
import org.junit.jupiter.api.Test

class ProjectCollaboratorServiceImplTest {

    @Test
    fun `when collaborator is deleted, then their models should leave the project`() {
        val repository = mockk<ProjectCollaboratorRepository>(relaxUnitFun = true)
        val modelRepository = mockk<DataModelRepository>(relaxed = true)
        val collaborator = ProjectCollaborator(
            id = ProjectCollaborator.Id(projectId = 4, userId = 8),
            project = mockk(),
            user = mockk(),
            role = ProjectCollaborationRole.CONTRIBUTOR,
        )

        ProjectCollaboratorServiceImpl(repository, modelRepository).deleteCollaborator(collaborator)

        verify { repository.delete(collaborator) }
        verify { modelRepository.removeFromProject(projectId = 4, ownerId = 8) }
    }
}
