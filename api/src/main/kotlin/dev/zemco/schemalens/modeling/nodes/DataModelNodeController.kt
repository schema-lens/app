package dev.zemco.schemalens.modeling.nodes

import dev.zemco.schemalens.modeling.fields.DataModelNodeFieldEditRequestInvalidException
import dev.zemco.schemalens.modeling.models.DataModelModificationDto
import dev.zemco.schemalens.modeling.models.OwnedDataModel
import dev.zemco.schemalens.validation.OnCreate
import dev.zemco.schemalens.validation.OnUpdate
import org.springframework.http.HttpStatus
import org.springframework.validation.annotation.Validated
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController

@RestController
@RequestMapping("/model/{model}/node")
class DataModelNodeController(
    private val service: DataModelNodeService,
) {

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun createNode(
        @PathVariable model: OwnedDataModel,
        @RequestBody @Validated(OnCreate::class) dto: DataModelNodeDefinitionInputDto,
    ): DataModelNodeDto = service.createNode(model.id, dto)

    @PutMapping("/{nodeId}/definition")
    fun updateNodeDefinition(
        @PathVariable model: OwnedDataModel,
        @PathVariable nodeId: Long,
        @RequestBody @Validated(OnUpdate::class) dto: DataModelNodeDefinitionInputDto,
    ): DataModelModificationDto = service.updateNodeDefinition(model.id, nodeId, dto)

    @DeleteMapping("/{nodeId}")
    fun deleteNode(
        @PathVariable model: OwnedDataModel,
        @PathVariable nodeId: Long,
    ): DataModelModificationDto = service.deleteNode(model.id, nodeId)

    @ExceptionHandler(
        DataModelNodeFieldEditRequestInvalidException::class,
        DataModelNodeEdgeConstraintNamesInvalidException::class,
    )
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    fun handleInvalidDefinition() = Unit
}
