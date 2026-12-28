package dev.zemco.schemalens.modeling.lock

import dev.zemco.schemalens.auth.UserService
import jakarta.servlet.http.HttpServletRequest
import org.springframework.data.repository.findByIdOrNull
import org.springframework.stereotype.Component

const val EDIT_SESSION_HEADER = "X-Edit-Session"

class DataModelNotLockedException : RuntimeException("Data model is not locked for editing by this session")

/**
 * Must be used while the row of the model is locked, so that the edit lock cannot change hands before the transaction ends.
 * An expired lock is still accepted, because nobody else could have edited the model until it is taken over.
 */
@Component
class DataModelEditLockGuard(
    private val repository: DataModelEditLockRepository,
    private val userService: UserService,
    private val request: HttpServletRequest,
) {
    fun requireHeld(modelId: Long) {
        val sessionId = request.getHeader(EDIT_SESSION_HEADER)
        val lock = repository.findByIdOrNull(modelId)

        if (lock == null || !lock.isHeldBy(userService.getCurrentUser().id!!, sessionId)) {
            throw DataModelNotLockedException()
        }
    }
}
