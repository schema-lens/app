package dev.zemco.schemalens.captcha

import org.springframework.boot.context.properties.ConfigurationProperties

@ConfigurationProperties(prefix = "captcha")
data class CaptchaConfiguration(
    val signingKey: String? = null,
)
