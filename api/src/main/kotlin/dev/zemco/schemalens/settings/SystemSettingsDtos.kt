package dev.zemco.schemalens.settings

data class PublicSystemSettingsDto(
    val registrationEnabled: Boolean,
    val landingPageEnabled: Boolean,
    val hostValidation: SystemSettings.HostValidation,
    val ipVersion: SystemSettings.IpVersion,
)
