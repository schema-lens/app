package dev.zemco.schemalens.captcha

import org.springframework.http.CacheControl
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RestController

@RestController
class CaptchaController(private val captchaService: CaptchaService) {

    @GetMapping("/captcha", produces = [MediaType.APPLICATION_JSON_VALUE])
    fun challenge(): ResponseEntity<String> =
        captchaService.createChallenge().let {
            ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(it.toJson())
        }
}
