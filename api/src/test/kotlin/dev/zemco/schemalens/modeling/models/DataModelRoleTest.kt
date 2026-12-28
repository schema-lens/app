package dev.zemco.schemalens.modeling.models

import dev.zemco.schemalens.projects.collaborators.ProjectCollaborationRole
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource

class DataModelRoleTest {

    @Test
    fun `when user owns the model, then role should be owner regardless of project role`() {
        val role = DataModelRole.resolve(USER, modelOwnerId = USER, projectOwnerId = OTHER, ProjectCollaborationRole.VIEWER)
        assertEquals(DataModelRole.OWNER, role)
    }

    @Test
    fun `when user owns the project, then role should be editor`() {
        val role = DataModelRole.resolve(USER, modelOwnerId = OTHER, projectOwnerId = USER, collaborationRole = null)
        assertEquals(DataModelRole.EDITOR, role)
    }

    @ParameterizedTest
    @CsvSource("MANAGER,EDITOR", "ADMIN,EDITOR", "CONTRIBUTOR,EDITOR", "VIEWER,VIEWER")
    fun `when user collaborates on the project, then role should follow the project role`(
        collaborationRole: ProjectCollaborationRole,
        expected: DataModelRole,
    ) {
        assertEquals(expected, DataModelRole.resolve(USER, OTHER, OTHER, collaborationRole))
    }

    @Test
    fun `when user has no relation to the model, then there should be no role`() {
        assertEquals(null, DataModelRole.resolve(USER, OTHER, OTHER, collaborationRole = null))
        assertEquals(null, DataModelRole.resolve(USER, OTHER, projectOwnerId = null, collaborationRole = null))
    }

    private companion object {
        const val USER = 1L
        const val OTHER = 2L
    }
}
