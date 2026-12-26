package dev.zemco.schemalens.settings

import dev.zemco.schemalens.modeling.constraints.DataModelConstraintNamePatterns
import jakarta.persistence.Column
import jakarta.persistence.Embedded
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Id

@Entity
class SystemSettings(
    @Id
    var id: Long = DEFAULT_ID,

    @Column(nullable = false)
    var registrationEnabled: Boolean = true,

    @Column(nullable = false)
    var registrationCaptchaEnabled: Boolean = false,

    @Column(nullable = false)
    var landingPageEnabled: Boolean = false,

    var maxProjectsPerUser: Int? = null,
    var maxModelsPerUser: Int? = null,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    var hostValidation: HostValidation = HostValidation.NON_LOCAL_IP,

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    var ipVersion: IpVersion = IpVersion.BOTH,

    @Embedded
    var constraintNamePatterns: DataModelConstraintNamePatterns = DataModelConstraintNamePatterns(),
) {
    enum class HostValidation { NON_LOCAL_IP, IP_ONLY, FULL }
    enum class IpVersion { BOTH, IPV4, IPV6 }

    companion object {
        const val DEFAULT_ID = 1L
    }
}
