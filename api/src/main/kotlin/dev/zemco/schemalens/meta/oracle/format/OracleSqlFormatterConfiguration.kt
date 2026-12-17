package dev.zemco.schemalens.meta.oracle.format

import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Qualifier
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.boot.context.properties.EnableConfigurationProperties
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.http.client.JdkClientHttpRequestFactory
import org.springframework.web.client.RestClient
import java.time.Duration

@Configuration
@EnableConfigurationProperties(OracleSqlFormatterProperties::class)
class OracleSqlFormatterConfiguration(
    private val oracleSqlFormatterProperties: OracleSqlFormatterProperties,
) {

    @Bean
    @Qualifier(REST_CLIENT_QUALIFIER)
    @ConditionalOnProperty("oracle.format.api-base-url")
    fun oracleSqlFormatterRestClient(): RestClient =
        RestClient.builder()
            .requestFactory(JdkClientHttpRequestFactory().apply { setReadTimeout(REQUEST_TIMEOUT) })
            .baseUrl(oracleSqlFormatterProperties.apiBaseUrl!!)
            .build()

    @Bean
    fun oracleSqlFormatter(@Qualifier(REST_CLIENT_QUALIFIER) restClient: RestClient?): OracleSqlFormatter =
        restClient?.let { createApiServiceFormatter(it) } ?: createTrimFormatter()

    private fun createApiServiceFormatter(restClient: RestClient): OracleSqlFormatter {
        val formatter = ApiServiceOracleSqlFormatter(restClient)
        LOGGER.info("Using API service Oracle formatter with API base url: {}", oracleSqlFormatterProperties.apiBaseUrl)
        return formatter
    }

    private fun createTrimFormatter(): OracleSqlFormatter {
        val formatter = TrimOracleSqlFormatter()
        LOGGER.info("Using trim Oracle formatter")
        return formatter
    }

    companion object {
        const val REST_CLIENT_QUALIFIER = "oracleSqlFormatter"
        private val REQUEST_TIMEOUT = Duration.ofMinutes(15)
        private val LOGGER = LoggerFactory.getLogger(OracleSqlFormatterConfiguration::class.java)
    }
}
