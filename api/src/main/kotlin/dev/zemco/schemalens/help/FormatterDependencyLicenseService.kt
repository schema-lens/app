package dev.zemco.schemalens.help

import dev.zemco.schemalens.meta.oracle.format.OracleSqlFormatterConfiguration
import org.springframework.beans.factory.annotation.Qualifier
import org.springframework.http.MediaType
import org.springframework.stereotype.Service
import org.springframework.web.client.HttpClientErrorException
import org.springframework.web.client.RestClient
import org.springframework.web.client.body

@Service
@Qualifier("formatter")
class FormatterDependencyLicenseService(
    @Qualifier(OracleSqlFormatterConfiguration.REST_CLIENT_QUALIFIER) private val restClient: RestClient?,
) : DependencyLicenseService {

    private val formatterDependencyLicenses: List<DependencyLicenseDto> by lazy {
        fetchDependencyLicenses()
    }

    override fun getDependencyLicenses(): List<DependencyLicenseDto> = formatterDependencyLicenses

    private fun fetchDependencyLicenses(): List<DependencyLicenseDto> {
        val restClient = restClient ?: return emptyList()

        val dependencyLicenses = try {
            restClient.get()
                .uri(LICENSES_ENDPOINT)
                .accept(MediaType.APPLICATION_JSON)
                .retrieve()
                .body<List<FormatterDependencyLicense>>()
                .orEmpty()
        } catch (_: HttpClientErrorException.NotFound) {
            return emptyList()
        }

        return dependencyLicenses.map { (val name, val version, val licenses, val text) ->
            DependencyLicenseDto(
                name = name,
                version = version,
                licenses = licenses.map { DependencyLicenseDto.LicenseDto(it, null) },
                text = text,
            )
        }
    }

    internal data class FormatterDependencyLicense(
        val name: String,
        val version: String?,
        val licenses: List<String> = emptyList(),
        val text: String?,
    )

    private companion object {
        private const val LICENSES_ENDPOINT = "/licenses"
    }
}
