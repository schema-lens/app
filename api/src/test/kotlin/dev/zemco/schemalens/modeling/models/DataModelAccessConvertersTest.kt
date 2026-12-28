package dev.zemco.schemalens.modeling.models

import dev.zemco.schemalens.ResourceNotFoundException
import dev.zemco.schemalens.auth.ResourceAccessDeniedException
import dev.zemco.schemalens.auth.User
import dev.zemco.schemalens.auth.UserService
import io.mockk.every
import io.mockk.mockk
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows

class DataModelAccessConvertersTest {

    private val dataModelService = mockk<DataModelService>()
    private val userService = mockk<UserService> {
        every { getCurrentUser() } returns mockk<User> { every { id } returns 7 }
    }
    private val resolver = DataModelAccessResolver(dataModelService, userService)

    private val accessible = AccessibleDataModelConverter(resolver)
    private val editable = EditableDataModelConverter(resolver)
    private val owned = OwnedDataModelConverter(resolver)

    @Test
    fun `when user has no role, then model should not be found`() {
        every { dataModelService.getRole(3, 7) } returns null
        assertThrows<ResourceNotFoundException> { accessible.convert("3") }
        assertThrows<ResourceNotFoundException> { editable.convert("3") }
        assertThrows<ResourceNotFoundException> { owned.convert("3") }
    }

    @Test
    fun `when user is viewer, then model should only be readable`() {
        every { dataModelService.getRole(3, 7) } returns DataModelRole.VIEWER
        assertEquals(AccessibleDataModel(3, DataModelRole.VIEWER), accessible.convert("3"))
        assertThrows<ResourceAccessDeniedException> { editable.convert("3") }
        assertThrows<ResourceAccessDeniedException> { owned.convert("3") }
    }

    @Test
    fun `when user is editor, then model should be editable but not owned`() {
        every { dataModelService.getRole(3, 7) } returns DataModelRole.EDITOR
        assertEquals(EditableDataModel(3), editable.convert("3"))
        assertThrows<ResourceAccessDeniedException> { owned.convert("3") }
    }

    @Test
    fun `when user is owner, then model should be owned`() {
        every { dataModelService.getRole(3, 7) } returns DataModelRole.OWNER
        assertEquals(OwnedDataModel(3), owned.convert("3"))
    }

    @Test
    fun `when model id is not a number, then exception should be thrown`() {
        assertThrows<IllegalArgumentException> { accessible.convert("abc") }
    }
}
