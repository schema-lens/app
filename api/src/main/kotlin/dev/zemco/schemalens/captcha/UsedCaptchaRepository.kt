package dev.zemco.schemalens.captcha

import java.time.Duration

interface UsedCaptchaRepository {
    fun consume(nonce: String, lifetime: Duration)
}
