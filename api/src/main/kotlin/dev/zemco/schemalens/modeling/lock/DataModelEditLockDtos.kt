package dev.zemco.schemalens.modeling.lock

import dev.zemco.schemalens.modeling.models.DataModelRole
import java.util.UUID

data class DataModelEditLocationDto(
    val type: DataModelEditLocationType,
    val id: Long? = null,
)

data class DataModelEditLockAcquireDto(
    val location: DataModelEditLocationDto,
    /** Session of the same browser tab before it was reloaded. */
    val previousSessionId: UUID? = null,
)

data class DataModelEditLockRenewDto(
    val location: DataModelEditLocationDto,
)

data class DataModelEditLockStatusDto(
    /** Whether the requesting session is the one that is editing. */
    val held: Boolean,
    val role: DataModelRole,
    val editor: DataModelEditorDto?,
    val settings: DataModelEditLockSettingsDto,
)

data class DataModelEditorDto(
    val username: String,
    val isCurrentUser: Boolean,
    val location: DataModelEditLocationDto,
    val locationName: String?,
)

data class DataModelEditLockSettingsDto(
    val refreshIntervalMs: Long,
    val viewerRefreshIntervalMs: Long,
    val inactivityTimeoutMs: Long,
    val inactivityWarningMs: Long,
) {
    companion object {
        fun from(properties: DataModelEditLockProperties): DataModelEditLockSettingsDto =
            DataModelEditLockSettingsDto(
                refreshIntervalMs = properties.refreshInterval.toMillis(),
                viewerRefreshIntervalMs = properties.viewerRefreshInterval.toMillis(),
                inactivityTimeoutMs = properties.inactivityTimeout.toMillis(),
                inactivityWarningMs = properties.inactivityWarning.toMillis(),
            )
    }
}
