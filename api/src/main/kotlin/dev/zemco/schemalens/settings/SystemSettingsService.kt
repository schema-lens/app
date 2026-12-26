package dev.zemco.schemalens.settings

import dev.zemco.schemalens.modeling.constraints.DataModelConstraintNamePatterns

interface SystemSettingsService {
    fun getSettings(): SystemSettings
    fun updateSettings(settings: SystemSettings): SystemSettings
    fun updateConstraintNamePatterns(patterns: DataModelConstraintNamePatterns): SystemSettings
}
