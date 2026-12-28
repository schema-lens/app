package dev.zemco.schemalens.modeling.lock

import dev.zemco.schemalens.auth.User
import dev.zemco.schemalens.auth.UserService
import dev.zemco.schemalens.modeling.models.AccessibleDataModel
import dev.zemco.schemalens.modeling.models.DataModelLoader
import dev.zemco.schemalens.modeling.models.DataModelRole
import io.mockk.every
import io.mockk.mockk
import jakarta.servlet.http.HttpServletRequest
import org.junit.jupiter.api.Assertions.assertDoesNotThrow
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.util.Optional
import java.util.UUID

class DataModelEditLockServiceImplTest {

    private var now = Instant.parse("2026-12-28T12:00:00Z")
    private val clock = mockk<Clock> { every { instant() } answers { now } }
    private var stored: DataModelEditLock? = null
    private val repository = mockk<DataModelEditLockRepository> {
        every { findById(MODEL_ID) } answers { Optional.ofNullable(stored) }
        every { save(any<DataModelEditLock>()) } answers { firstArg<DataModelEditLock>().also { stored = it } }
        every { delete(any()) } answers { stored = null }
    }
    private val modelLoader = mockk<DataModelLoader> { every { load(MODEL_ID, any()) } returns mockk() }
    private val locationResolver = mockk<DataModelEditLocationResolver> {
        every { resolveName(MODEL_ID, any(), any()) } returns "Orders"
    }
    private val service = DataModelEditLockServiceImpl(
        repository, modelLoader, locationResolver, DataModelEditLockProperties(timeout = TIMEOUT), clock,
    )

    @Test
    fun `when nobody edits, then first session should get the lock`() {
        val status = acquire(ANNA, SESSION_A)
        assertTrue(status.held)
        assertEquals("anna", status.editor?.username)
        assertEquals(DIAGRAM, status.editor?.location)
        assertEquals("Orders", status.editor?.locationName)
    }

    @Test
    fun `when somebody edits, then others should see who and where`() {
        acquire(ANNA, SESSION_A)
        val status = acquire(BOB, SESSION_B)
        assertFalse(status.held)
        assertEquals("anna", status.editor?.username)
        assertEquals(false, status.editor?.isCurrentUser)
        assertEquals(DIAGRAM, status.editor?.location)
    }

    @Test
    fun `when user opens a second window, then it should not get the lock`() {
        acquire(ANNA, SESSION_A)
        val status = acquire(ANNA, SESSION_B)
        assertFalse(status.held)
        assertEquals(true, status.editor?.isCurrentUser)
    }

    @Test
    fun `when page is reloaded, then it should take over its lock and late release should not drop it`() {
        acquire(ANNA, SESSION_A)
        assertTrue(acquire(ANNA, SESSION_B, previous = SESSION_A).held)
        service.release(EDITABLE, ANNA, SESSION_A)
        assertTrue(renew(ANNA, SESSION_B).held)
    }

    @Test
    fun `when somebody else knows the session id, then they should not take over the lock`() {
        acquire(ANNA, SESSION_A)
        assertFalse(acquire(BOB, SESSION_B, previous = SESSION_A).held)
        assertFalse(acquire(BOB, SESSION_A).held)
        assertFalse(renew(BOB, SESSION_A).held)
    }

    @Test
    fun `when lock is released, then next session should get it`() {
        acquire(ANNA, SESSION_A)
        service.release(EDITABLE, ANNA, SESSION_A)
        assertNull(service.getStatus(EDITABLE, BOB, SESSION_B).editor)
        assertTrue(acquire(BOB, SESSION_B).held)
    }

    @Test
    fun `when lock is not refreshed until timeout, then it should be free`() {
        acquire(ANNA, SESSION_A)

        now += TIMEOUT - Duration.ofMillis(1)
        assertFalse(acquire(BOB, SESSION_B).held)

        now += Duration.ofMillis(1)
        assertNull(service.getStatus(EDITABLE, BOB, SESSION_B).editor)
        assertTrue(acquire(BOB, SESSION_B).held)
        assertFalse(renew(ANNA, SESSION_A).held)
    }

    @Test
    fun `when lock is refreshed, then it should not expire and should follow the location`() {
        acquire(ANNA, SESSION_A)
        now += Duration.ofSeconds(90)
        renew(ANNA, SESSION_A, DataModelEditLocationDto(DataModelEditLocationType.NODE, 6))
        now += Duration.ofSeconds(90)

        val status = acquire(BOB, SESSION_B)
        assertFalse(status.held)
        assertEquals(DataModelEditLocationDto(DataModelEditLocationType.NODE, 6), status.editor?.location)
    }

    @Test
    fun `when connection returns after timeout and nobody took the lock, then editing should continue`() {
        acquire(ANNA, SESSION_A)
        now += TIMEOUT.multipliedBy(5)
        assertTrue(renew(ANNA, SESSION_A).held)
    }

    @Test
    fun `when somebody edited during the disconnect and left, then old session should not continue`() {
        acquire(ANNA, SESSION_A)
        now += TIMEOUT
        acquire(BOB, SESSION_B)
        service.release(EDITABLE, BOB, SESSION_B)
        assertFalse(renew(ANNA, SESSION_A).held)
    }

    @Test
    fun `when viewer opens the model, then they should never get the lock`() {
        val status = service.acquire(VIEWABLE, BOB, SESSION_B, DataModelEditLockAcquireDto(DIAGRAM))
        assertFalse(status.held)
        assertEquals(DataModelRole.VIEWER, status.role)
        assertNull(status.editor)
    }

    @Test
    fun `when editor becomes viewer, then refresh should free the lock`() {
        acquire(BOB, SESSION_B)
        assertFalse(service.renew(VIEWABLE, BOB, SESSION_B, DataModelEditLockRenewDto(DIAGRAM)).held)
        assertTrue(acquire(ANNA, SESSION_A).held)
    }

    @Test
    fun `when changing the model, then guard should only accept the session with the lock`() {
        acquire(ANNA, SESSION_A)
        assertDoesNotThrow { guard(ANNA, SESSION_A).requireHeld(MODEL_ID) }
        assertThrows<DataModelNotLockedException> { guard(ANNA, SESSION_B).requireHeld(MODEL_ID) }
        assertThrows<DataModelNotLockedException> { guard(BOB, SESSION_A).requireHeld(MODEL_ID) }
        assertThrows<DataModelNotLockedException> { guard(ANNA, null).requireHeld(MODEL_ID) }

        service.release(EDITABLE, ANNA, SESSION_A)
        assertThrows<DataModelNotLockedException> { guard(ANNA, SESSION_A).requireHeld(MODEL_ID) }
    }

    private fun guard(user: User, sessionId: UUID?) = DataModelEditLockGuard(
        repository,
        mockk<UserService> { every { getCurrentUser() } returns user },
        mockk<HttpServletRequest> { every { getHeader("X-Edit-Session") } returns sessionId?.toString() },
    )

    private fun acquire(user: User, session: UUID, previous: UUID? = null) =
        service.acquire(EDITABLE, user, session, DataModelEditLockAcquireDto(DIAGRAM, previous))

    private fun renew(user: User, session: UUID, location: DataModelEditLocationDto = DIAGRAM) =
        service.renew(EDITABLE, user, session, DataModelEditLockRenewDto(location))

    private companion object {
        const val MODEL_ID = 3L
        val TIMEOUT: Duration = Duration.ofMinutes(2)
        val EDITABLE = AccessibleDataModel(MODEL_ID, DataModelRole.EDITOR)
        val VIEWABLE = AccessibleDataModel(MODEL_ID, DataModelRole.VIEWER)
        val DIAGRAM = DataModelEditLocationDto(DataModelEditLocationType.DIAGRAM, 5)
        val SESSION_A: UUID = UUID.randomUUID()
        val SESSION_B: UUID = UUID.randomUUID()
        val ANNA = User(id = 1, username = "anna", password = "", email = "")
        val BOB = User(id = 2, username = "bob", password = "", email = "")
    }
}
