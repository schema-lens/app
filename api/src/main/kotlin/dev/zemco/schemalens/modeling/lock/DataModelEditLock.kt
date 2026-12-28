package dev.zemco.schemalens.modeling.lock

import dev.zemco.schemalens.auth.User
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import java.time.Instant

@Entity
class DataModelEditLock(
    @Id
    @Column(name = "model_id")
    var modelId: Long,

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    var user: User,

    @Column(nullable = false, length = 36)
    var sessionId: String,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    var locationType: DataModelEditLocationType,

    var locationId: Long? = null,

    @Column(nullable = false)
    var expiresAt: Instant,
) {
    fun isHeldBy(userId: Long, sessionId: String?): Boolean =
        user.id == userId && this.sessionId == sessionId
}

enum class DataModelEditLocationType { DIAGRAM, NODE, EDGE, DATA_TYPE, PROPERTIES }
