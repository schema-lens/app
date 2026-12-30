package dev.zemco.schemalens.modeling.lock

import dev.zemco.schemalens.auth.User
import dev.zemco.schemalens.modeling.models.AccessibleDataModel
import java.util.UUID

interface DataModelEditLockService {
    fun acquire(model: AccessibleDataModel, user: User, sessionId: UUID, dto: DataModelEditLockAcquireDto): DataModelEditLockStatusDto
    fun renew(model: AccessibleDataModel, user: User, sessionId: UUID, dto: DataModelEditLockRenewDto): DataModelEditLockStatusDto
    fun release(model: AccessibleDataModel, user: User, sessionId: UUID)
    fun getStatus(model: AccessibleDataModel, user: User, sessionId: UUID): DataModelEditLockStatusDto
}
