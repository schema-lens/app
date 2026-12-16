package dev.zemco.schemalens.admin

import dev.zemco.schemalens.settings.SystemSettings.HostValidation
import dev.zemco.schemalens.settings.SystemSettings.IpVersion

data class AdminSystemSettingsDto(
    val registrationEnabled: Boolean,
    val landingPageEnabled: Boolean,
    val hostValidation: HostValidation,
    val ipVersion: IpVersion,
)
