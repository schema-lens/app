package dev.zemco.schemalens.modeling.imports

import dev.zemco.schemalens.auth.UserService
import dev.zemco.schemalens.projects.Project
import dev.zemco.schemalens.settings.UserLimitReachedException
import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController

@RestController
@RequestMapping("/model/import/{project}")
class DataModelImportController(
    private val importService: DataModelImportService,
    private val userService: UserService,
) {

    @PostMapping("/related-tables")
    fun getRelatedTables(
        @PathVariable project: Project,
        @RequestBody @Valid dto: DataModelImportTablesInputDto,
    ): List<DataModelImportTableDto> =
        importService.getRelatedTables(project, dto)

    @PostMapping("/preview")
    fun previewImport(
        @PathVariable project: Project,
        @RequestBody @Valid dto: DataModelImportTablesInputDto,
    ): DataModelImportPreviewDto =
        importService.previewImport(project, dto)

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun importModel(
        @PathVariable project: Project,
        @RequestBody @Valid dto: DataModelImportInputDto,
    ): DataModelImportResultDto =
        importService.importModel(project, dto, userService.getCurrentUser())

    @ExceptionHandler(UserLimitReachedException::class)
    @ResponseStatus(HttpStatus.CONFLICT)
    fun handleLimitReached() = Unit
}
