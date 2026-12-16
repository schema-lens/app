package dev.zemco.schemalens.settings

data class PublicSystemSettingsDto(
    val registrationEnabled: Boolean,
    val registrationCaptchaEnabled: Boolean,
    val landingPageEnabled: Boolean,
    val hostValidation: SystemSettings.HostValidation,
    val maxProjectsPerUser: Int?,
    val maxModelsPerUser: Int?,
    val ipVersion: SystemSettings.IpVersion,
)
