package dev.zemco.schemalens.settings

import org.springframework.data.repository.CrudRepository

interface SystemSettingsRepository : CrudRepository<SystemSettings, Long>
