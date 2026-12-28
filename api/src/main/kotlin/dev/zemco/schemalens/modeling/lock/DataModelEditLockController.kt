package dev.zemco.schemalens.modeling.lock

import dev.zemco.schemalens.auth.UserService
import dev.zemco.schemalens.modeling.models.AccessibleDataModel
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestHeader
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

@RestController
@RequestMapping("/model/{model}/lock")
class DataModelEditLockController(
    private val service: DataModelEditLockService,
    private val userService: UserService,
) {

    @GetMapping
    fun getStatus(
        @PathVariable model: AccessibleDataModel,
        @RequestHeader(EDIT_SESSION_HEADER) sessionId: UUID,
    ): DataModelEditLockStatusDto = service.getStatus(model, userService.getCurrentUser(), sessionId)

    @PostMapping
    fun acquire(
        @PathVariable model: AccessibleDataModel,
        @RequestHeader(EDIT_SESSION_HEADER) sessionId: UUID,
        @RequestBody dto: DataModelEditLockAcquireDto,
    ): DataModelEditLockStatusDto = service.acquire(model, userService.getCurrentUser(), sessionId, dto)

    @PutMapping
    fun renew(
        @PathVariable model: AccessibleDataModel,
        @RequestHeader(EDIT_SESSION_HEADER) sessionId: UUID,
        @RequestBody dto: DataModelEditLockRenewDto,
    ): DataModelEditLockStatusDto = service.renew(model, userService.getCurrentUser(), sessionId, dto)

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun release(
        @PathVariable model: AccessibleDataModel,
        @RequestHeader(EDIT_SESSION_HEADER) sessionId: UUID,
    ) = service.release(model, userService.getCurrentUser(), sessionId)
}
