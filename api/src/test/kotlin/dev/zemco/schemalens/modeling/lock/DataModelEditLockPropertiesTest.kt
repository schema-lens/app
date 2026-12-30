package dev.zemco.schemalens.modeling.lock

import org.junit.jupiter.api.Assertions.assertDoesNotThrow
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import java.time.Duration

class DataModelEditLockPropertiesTest {

    @Test
    fun `when defaults are used, then they should be valid`() {
        assertDoesNotThrow { DataModelEditLockProperties() }
    }

    @Test
    fun `when an interval is not positive, then it should be rejected`() {
        assertThrows<IllegalArgumentException> { DataModelEditLockProperties(refreshInterval = Duration.ZERO) }
        assertThrows<IllegalArgumentException> { DataModelEditLockProperties(viewerRefreshInterval = Duration.ZERO) }
        assertThrows<IllegalArgumentException> { DataModelEditLockProperties(inactivityWarning = Duration.ofSeconds(-1)) }
    }

    @Test
    fun `when timeout is not longer than refresh interval, then it should be rejected`() {
        assertThrows<IllegalArgumentException> {
            DataModelEditLockProperties(refreshInterval = Duration.ofSeconds(30), timeout = Duration.ofSeconds(30))
        }
    }
}
