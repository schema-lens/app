package dev.zemco.schemalens.captcha

import org.altcha.altcha.v2.Altcha

interface CaptchaService {
    fun createChallenge(): Altcha.Challenge
    fun validate(captcha: String)
}
