package dev.zemco.schemalens.captcha

import org.altcha.altcha.v2.Altcha
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import java.time.Duration
import java.util.Base64

@Service
class CaptchaServiceImpl(
    configuration: CaptchaConfiguration,
    private val usedCaptchaRepository: UsedCaptchaRepository,
) : CaptchaService {

    private val secret = configuration.signingKey?.takeIf { it.isNotBlank() }?.let {
        val bytes = Base64.getDecoder().decode(it)
        require(bytes.size >= 32) { "CAPTCHA signing key must contain at least 32 bytes" }
        Altcha.bytesToHex(bytes)
    } ?: run {
        LoggerFactory.getLogger(CaptchaServiceImpl::class.java).warn("Generating a temporary CAPTCHA signing key")
        Altcha.bytesToHex(Altcha.randomBytes(32))
    }

    private val challengeOptions = Altcha.CreateChallengeOptions()
        .algorithm("PBKDF2/SHA-256")
        .cost(7500)
        .expiresInSeconds(LIFETIME.seconds)
        .hmacSignatureSecret(secret)

    override fun createChallenge(): Altcha.Challenge =
        Altcha.createChallenge(challengeOptions)

    override fun validate(captcha: String) {
        val nonce = verifiedNonce(captcha) ?: throw InvalidCaptchaException()
        usedCaptchaRepository.consume(nonce, LIFETIME)
    }

    private fun verifiedNonce(captcha: String): String? = try {
        val payload = Altcha.parsePayload(captcha)
        val result = Altcha.verifySolution(payload.challenge, payload.solution, secret, Altcha.pbkdf2())
        if (result.verified) payload.challenge.parameters.nonce else null
    } catch (_: Exception) {
        null
    }

    private companion object {
        private val LIFETIME = Duration.ofMinutes(5)
    }
}
