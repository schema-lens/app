package dev.zemco.schemalens.admin

import dev.zemco.schemalens.modeling.constraints.DataModelConstraintNamePatternsDto
import dev.zemco.schemalens.settings.SystemSettingsService
import dev.zemco.schemalens.validation.OnUpdate
import org.springframework.validation.annotation.Validated
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

@RestController
@RequestMapping("/admin/constraint-name-patterns")
class AdminConstraintNamePatternsController(
    private val systemSettingsService: SystemSettingsService,
) {
    @GetMapping
    fun getPatterns(): DataModelConstraintNamePatternsDto =
        DataModelConstraintNamePatternsDto.from(systemSettingsService.getSettings().constraintNamePatterns)

    @PutMapping
    fun updatePatterns(
        @RequestBody @Validated(OnUpdate::class) dto: DataModelConstraintNamePatternsDto,
    ): DataModelConstraintNamePatternsDto {
        val settings = systemSettingsService.updateConstraintNamePatterns(dto.toEntity())
        return DataModelConstraintNamePatternsDto.from(settings.constraintNamePatterns)
    }
}
