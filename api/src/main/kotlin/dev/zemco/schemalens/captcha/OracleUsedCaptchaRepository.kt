package dev.zemco.schemalens.captcha

import org.springframework.dao.DuplicateKeyException
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.stereotype.Repository
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import java.time.Duration

@Repository
class OracleUsedCaptchaRepository(private val jdbcTemplate: JdbcTemplate) : UsedCaptchaRepository {

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    override fun consume(nonce: String, lifetime: Duration) {
        try {
            jdbcTemplate.update("INSERT INTO used_captcha (nonce) VALUES (?)", nonce)
        } catch (_: DuplicateKeyException) {
            throw InvalidCaptchaException()
        }

        jdbcTemplate.update(
            "DELETE FROM used_captcha WHERE used_at < SYSTIMESTAMP - NUMTODSINTERVAL(?, 'SECOND')",
            lifetime.seconds,
        )
    }
}
