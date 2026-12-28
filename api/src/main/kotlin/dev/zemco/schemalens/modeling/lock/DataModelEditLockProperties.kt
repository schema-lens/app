package dev.zemco.schemalens.modeling.lock

import org.springframework.boot.context.properties.ConfigurationProperties
import java.time.Duration

@ConfigurationProperties(prefix = "data-model.edit-lock")
data class DataModelEditLockProperties(
    val refreshInterval: Duration = Duration.ofSeconds(30),
    val timeout: Duration = Duration.ofMinutes(2),
    val viewerRefreshInterval: Duration = Duration.ofSeconds(30),
    val inactivityTimeout: Duration = Duration.ofMinutes(10),
    val inactivityWarning: Duration = Duration.ofSeconds(60),
) {
    init {
        mapOf(
            "refresh-interval" to refreshInterval,
            "timeout" to timeout,
            "viewer-refresh-interval" to viewerRefreshInterval,
            "inactivity-timeout" to inactivityTimeout,
            "inactivity-warning" to inactivityWarning,
        ).forEach { (name, value) ->
            require(value.isPositive) { "data-model.edit-lock.$name must be positive" }
        }
        require(timeout > refreshInterval) {
            "data-model.edit-lock.timeout must be longer than data-model.edit-lock.refresh-interval"
        }
    }
}
