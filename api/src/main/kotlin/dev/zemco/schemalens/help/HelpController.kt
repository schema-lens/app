package dev.zemco.schemalens.help

import dev.zemco.schemalens.locale.Locale
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Qualifier
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.client.RestClientException

@RestController
@RequestMapping("/help")
class HelpController(
    private val faqPostService: FaqPostService,
    @Qualifier("api") private val apiDependencyLicenseService: DependencyLicenseService,
    @Qualifier("formatter") private val formatterDependencyLicenseService: DependencyLicenseService,
) {

    @GetMapping("/faq/{locale}")
    fun getFaqPosts(@PathVariable locale: Locale): List<FaqPostDto> =
        faqPostService.getFaqPostsForLocale(locale).sortedBy { it.id }.map {
            FaqPostDto(it.title, it.answer)
        }

    @GetMapping("/license/api")
    fun getApiDependencyLicenses(): List<DependencyLicenseDto> =
        apiDependencyLicenseService.getDependencyLicenses()

    @GetMapping("/license/formatter")
    fun getFormatterDependencyLicenses(): List<DependencyLicenseDto> =
        formatterDependencyLicenseService.getDependencyLicenses()

    @ExceptionHandler(RestClientException::class)
    @ResponseStatus(HttpStatus.BAD_GATEWAY)
    fun handleRestClientException(ex: RestClientException) =
        LOGGER.warn("Could not load formatter dependency licenses", ex)

    private companion object {
        private val LOGGER = LoggerFactory.getLogger(HelpController::class.java)
    }
}
