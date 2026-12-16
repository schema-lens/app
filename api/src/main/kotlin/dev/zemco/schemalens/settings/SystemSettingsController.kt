package dev.zemco.schemalens.settings

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

@RestController
@RequestMapping("/settings")
class SystemSettingsController(
    private val systemSettingsService: SystemSettingsService,
) {

    @GetMapping("/public")
    fun getPublicSettings(): PublicSystemSettingsDto =
        systemSettingsService.getSettings().let {
            PublicSystemSettingsDto(
                registrationEnabled = it.registrationEnabled,
                registrationCaptchaEnabled = it.registrationCaptchaEnabled,
                landingPageEnabled = it.landingPageEnabled,
                hostValidation = it.hostValidation,
                maxProjectsPerUser = it.maxProjectsPerUser,
                maxModelsPerUser = it.maxModelsPerUser,
                ipVersion = it.ipVersion,
            )
        }

}
