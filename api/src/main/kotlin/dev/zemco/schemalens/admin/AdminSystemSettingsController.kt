package dev.zemco.schemalens.admin

import dev.zemco.schemalens.settings.SystemSettings
import dev.zemco.schemalens.settings.SystemSettingsService
import jakarta.validation.Valid
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

@RestController
@RequestMapping("/admin/settings")
class AdminSystemSettingsController(
    private val systemSettingsService: SystemSettingsService,
) {
    @GetMapping
    fun getSettings(): AdminSystemSettingsDto =
        systemSettingsService.getSettings().mapToDto()

    @PutMapping
    fun updateSettings(@RequestBody @Valid settingsDto: AdminSystemSettingsDto): AdminSystemSettingsDto {
        val settings = SystemSettings(
            registrationEnabled = settingsDto.registrationEnabled,
            registrationCaptchaEnabled = settingsDto.registrationCaptchaEnabled,
            landingPageEnabled = settingsDto.landingPageEnabled,
            hostValidation = settingsDto.hostValidation,
            ipVersion = settingsDto.ipVersion,
            maxProjectsPerUser = settingsDto.maxProjectsPerUser,
            maxModelsPerUser = settingsDto.maxModelsPerUser,
            constraintNamePatterns = systemSettingsService.getSettings().constraintNamePatterns,
        )
        return systemSettingsService.updateSettings(settings).mapToDto()
    }

    private fun SystemSettings.mapToDto(): AdminSystemSettingsDto =
        AdminSystemSettingsDto(
            registrationEnabled = registrationEnabled,
            registrationCaptchaEnabled = registrationCaptchaEnabled,
            landingPageEnabled = landingPageEnabled,
            hostValidation = hostValidation,
            ipVersion = ipVersion,
            maxProjectsPerUser = maxProjectsPerUser,
            maxModelsPerUser = maxModelsPerUser,
        )
}
