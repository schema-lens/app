package dev.zemco.schemalens.settings

import dev.zemco.schemalens.modeling.constraints.DataModelConstraintNamePatterns
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service

@Service
class SystemSettingsServiceImpl(
    private val settingsRepository: SystemSettingsRepository,
) : SystemSettingsService {

    override fun getSettings(): SystemSettings =
        settingsRepository.findById(SystemSettings.DEFAULT_ID).orElse(null)
            ?: settingsRepository.save(SystemSettings()).also {
                LOGGER.info("Created default system settings")
            }

    override fun updateSettings(settings: SystemSettings): SystemSettings {
        settings.id = SystemSettings.DEFAULT_ID
        return settingsRepository.save(settings).also {
            LOGGER.info("Updated system settings: registrationEnabled={}", it.registrationEnabled)
        }
    }

    override fun updateConstraintNamePatterns(patterns: DataModelConstraintNamePatterns): SystemSettings {
        val settings = getSettings().apply { constraintNamePatterns = patterns }
        return settingsRepository.save(settings)
    }

    private companion object {
        private val LOGGER = LoggerFactory.getLogger(SystemSettingsServiceImpl::class.java)
    }
}
