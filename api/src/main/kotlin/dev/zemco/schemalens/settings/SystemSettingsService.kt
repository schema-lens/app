package dev.zemco.schemalens.settings

interface SystemSettingsService {
    fun getSettings(): SystemSettings
    fun updateSettings(settings: SystemSettings): SystemSettings
}
