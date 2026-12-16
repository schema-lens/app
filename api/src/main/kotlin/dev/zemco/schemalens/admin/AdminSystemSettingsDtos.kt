package dev.zemco.schemalens.admin

import dev.zemco.schemalens.settings.SystemSettings.HostValidation
import dev.zemco.schemalens.settings.SystemSettings.IpVersion
import jakarta.validation.constraints.Min

data class AdminSystemSettingsDto(
    val registrationEnabled: Boolean,
    val registrationCaptchaEnabled: Boolean,
    val landingPageEnabled: Boolean,
    val hostValidation: HostValidation,
    val ipVersion: IpVersion,

    @field:Min(0)
    val maxProjectsPerUser: Int? = null,

    @field:Min(0)
    val maxModelsPerUser: Int? = null,
)
