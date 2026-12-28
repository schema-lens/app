package dev.zemco.schemalens.modeling.models

import dev.zemco.schemalens.auth.UserService
import dev.zemco.schemalens.settings.UserLimitReachedException
import dev.zemco.schemalens.validation.OnCreate
import dev.zemco.schemalens.validation.OnUpdate
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.*
import org.springframework.validation.annotation.Validated

@RestController
@RequestMapping("/model")
class DataModelController(
    private val service: DataModelService,
    private val userService: UserService
) {

    @GetMapping
    fun getAllModels(): List<DataModelDto> {
        val user = userService.getCurrentUser()
        return service.getAllModels(user.id!!)
    }

    @GetMapping("/{model}")
    fun getModel(@PathVariable model: AccessibleDataModel): DataModelDetailsDto =
        service.getModelDetails(model.id)

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun createModel(@RequestBody @Validated(OnCreate::class) dto: DataModelInputDto): DataModelDto {
        val user = userService.getCurrentUser()
        return service.createModel(dto, user)
    }

    @PutMapping("/{model}")
    fun updateModel(
        @PathVariable model: EditableDataModel,
        @RequestBody @Validated(OnUpdate::class) dto: DataModelInputDto
    ): DataModelDto = service.updateModel(model.id, dto, userService.getCurrentUser())
    
    @DeleteMapping("/{model}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun deleteModel(@PathVariable model: OwnedDataModel) {
        service.deleteModel(model.id)
    }

    @ExceptionHandler(UserLimitReachedException::class)
    @ResponseStatus(HttpStatus.CONFLICT)
    fun handleLimitReached() = Unit
}
