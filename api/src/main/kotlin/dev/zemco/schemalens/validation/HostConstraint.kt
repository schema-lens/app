package dev.zemco.schemalens.validation

import dev.zemco.schemalens.settings.SystemSettings.HostValidation
import dev.zemco.schemalens.settings.SystemSettings.IpVersion
import dev.zemco.schemalens.settings.SystemSettingsService
import jakarta.validation.Constraint
import jakarta.validation.ConstraintValidator
import jakarta.validation.ConstraintValidatorContext
import jakarta.validation.Payload
import org.apache.commons.validator.routines.InetAddressValidator
import org.springframework.stereotype.Component
import java.net.InetAddress
import kotlin.reflect.KClass

@Constraint(validatedBy = [HostValidator::class])
@Retention(AnnotationRetention.RUNTIME)
@Target(AnnotationTarget.FIELD)
annotation class HostConstraint(
    val message: String = "Invalid host",
    val groups: Array<KClass<*>> = [],
    val payload: Array<KClass<out Payload>> = [],
)

@Component
class HostValidator(
    private val settingsService: SystemSettingsService,
) : ConstraintValidator<HostConstraint, String> {

    override fun isValid(value: String?, context: ConstraintValidatorContext): Boolean {
        if (value == null) {
            return true
        }
        if (value.isBlank() || value.length > HOSTNAME_DNS_LIMIT) {
            return false
        }

        val settings = settingsService.getSettings()

        if (!IP_VALIDATOR.isValid(value)) {
            return settings.hostValidation == HostValidation.FULL
                && !NUMERIC_HOST.matches(value)
                && value.split('.').all(HOST_LABEL::matches)
        }

        if ('%' in value || '/' in value) {
            return false
        }

        val address = try {
            InetAddress.ofLiteral(value)
        } catch (_: IllegalArgumentException) {
            return false
        }

        val bytes = address.address
        val version = if (bytes.size == 4) IpVersion.IPV4 else IpVersion.IPV6

        if (settings.ipVersion != IpVersion.BOTH && settings.ipVersion != version) {
            return false
        }
        if (settings.hostValidation != HostValidation.NON_LOCAL_IP) {
            return true
        }
        if (version == IpVersion.IPV4 && bytes[0].toInt() == 0) {
            return false
        }

        return !isUniqueLocal(version, bytes)
            && !address.isLoopbackAddress
            && !address.isLinkLocalAddress
            && !address.isSiteLocalAddress
            && !address.isMulticastAddress
            && !address.isAnyLocalAddress
    }

    private fun isUniqueLocal(version: IpVersion, addressBytes: ByteArray): Boolean =
        version == IpVersion.IPV6 && (addressBytes[0].toInt() and 0xfe) == 0xfc

    private companion object {
        private val IP_VALIDATOR = InetAddressValidator.getInstance()
        private val HOST_LABEL = Regex("[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?")
        private val NUMERIC_HOST = Regex("[0-9.]+")
        private const val HOSTNAME_DNS_LIMIT = 253
    }
}
