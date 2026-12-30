package dev.zemco.schemalens.modeling.lock

import dev.zemco.schemalens.auth.User
import dev.zemco.schemalens.modeling.models.AccessibleDataModel
import dev.zemco.schemalens.modeling.models.DataModelAccess
import dev.zemco.schemalens.modeling.models.DataModelLoader
import org.springframework.data.repository.findByIdOrNull
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Clock
import java.util.UUID

@Service
class DataModelEditLockServiceImpl(
    private val repository: DataModelEditLockRepository,
    private val modelLoader: DataModelLoader,
    private val locationResolver: DataModelEditLocationResolver,
    private val properties: DataModelEditLockProperties,
    private val editLockClock: Clock,
) : DataModelEditLockService {

    @Transactional
    override fun acquire(
        model: AccessibleDataModel,
        user: User,
        sessionId: UUID,
        dto: DataModelEditLockAcquireDto,
    ): DataModelEditLockStatusDto {
        val lock = findForUpdate(model.id)

        if (!model.role.canEdit || (lock != null && !lock.canBeTakenBy(user, sessionId, dto.previousSessionId))) {
            return status(model, user, sessionId, lock)
        }

        val expiresAt = editLockClock.instant() + properties.timeout
        val acquired = lock?.also {
            it.user = user
            it.sessionId = sessionId.toString()
            it.locationType = dto.location.type
            it.locationId = dto.location.id
            it.expiresAt = expiresAt
        } ?: repository.save(
            DataModelEditLock(
                modelId = model.id,
                user = user,
                sessionId = sessionId.toString(),
                locationType = dto.location.type,
                locationId = dto.location.id,
                expiresAt = expiresAt,
            )
        )

        return status(model, user, sessionId, acquired)
    }

    @Transactional
    override fun renew(
        model: AccessibleDataModel,
        user: User,
        sessionId: UUID,
        dto: DataModelEditLockRenewDto,
    ): DataModelEditLockStatusDto {
        val lock = findForUpdate(model.id)

        if (lock == null || !lock.isHeldBy(user.id!!, sessionId.toString())) {
            return status(model, user, sessionId, lock)
        }

        if (!model.role.canEdit) {
            repository.delete(lock)
            return status(model, user, sessionId, lock = null)
        }

        lock.locationType = dto.location.type
        lock.locationId = dto.location.id
        lock.expiresAt = editLockClock.instant() + properties.timeout
        return status(model, user, sessionId, lock)
    }

    @Transactional
    override fun release(model: AccessibleDataModel, user: User, sessionId: UUID) {
        findForUpdate(model.id)
            ?.takeIf { it.isHeldBy(user.id!!, sessionId.toString()) }
            ?.let { repository.delete(it) }
    }

    @Transactional(readOnly = true)
    override fun getStatus(model: AccessibleDataModel, user: User, sessionId: UUID): DataModelEditLockStatusDto =
        status(model, user, sessionId, repository.findByIdOrNull(model.id))

    // read access in a read-write transaction locks the row of the model without requiring the edit lock
    private fun findForUpdate(modelId: Long): DataModelEditLock? {
        modelLoader.load(modelId, DataModelAccess.READ)
        return repository.findByIdOrNull(modelId)
    }

    private fun DataModelEditLock.canBeTakenBy(user: User, sessionId: UUID, previousSessionId: UUID?): Boolean =
        isExpired()
            || isHeldBy(user.id!!, sessionId.toString())
            || (previousSessionId != null && isHeldBy(user.id!!, previousSessionId.toString()))

    private fun DataModelEditLock.isExpired(): Boolean =
        expiresAt <= editLockClock.instant()

    private fun status(
        model: AccessibleDataModel,
        user: User,
        sessionId: UUID,
        lock: DataModelEditLock?,
    ): DataModelEditLockStatusDto =
        DataModelEditLockStatusDto(
            held = lock != null && lock.isHeldBy(user.id!!, sessionId.toString()),
            role = model.role,
            editor = lock?.takeUnless { it.isExpired() }?.let {
                DataModelEditorDto(
                    username = it.user.username,
                    isCurrentUser = it.user.id == user.id,
                    location = DataModelEditLocationDto(it.locationType, it.locationId),
                    locationName = locationResolver.resolveName(model.id, it.locationType, it.locationId),
                )
            },
            settings = DataModelEditLockSettingsDto.from(properties),
        )
}
