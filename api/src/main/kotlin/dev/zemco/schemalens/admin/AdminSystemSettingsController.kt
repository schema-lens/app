package dev.zemco.schemalens.admin

import dev.zemco.schemalens.settings.SystemSettings
import dev.zemco.schemalens.settings.SystemSettingsService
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
    fun updateSettings(@RequestBody settingsDto: AdminSystemSettingsDto): AdminSystemSettingsDto {
        val settings = SystemSettings(
            registrationEnabled = settingsDto.registrationEnabled,
            landingPageEnabled = settingsDto.landingPageEnabled,
            hostValidation = settingsDto.hostValidation,
            ipVersion = settingsDto.ipVersion,
        )
        return systemSettingsService.updateSettings(settings).mapToDto()
    }

    private fun SystemSettings.mapToDto(): AdminSystemSettingsDto =
        AdminSystemSettingsDto(
            registrationEnabled = registrationEnabled,
            landingPageEnabled = landingPageEnabled,
            hostValidation = hostValidation,
            ipVersion = ipVersion,
        )
}
