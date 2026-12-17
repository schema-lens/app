package dev.zemco.schemalens.help

import org.springframework.beans.factory.annotation.Qualifier
import org.springframework.beans.factory.annotation.Value
import org.springframework.core.io.Resource
import org.springframework.stereotype.Service
import tools.jackson.databind.json.JsonMapper
import tools.jackson.module.kotlin.readValue

@Service
@Qualifier("api")
class ApiDependencyLicenseService(
    @Value("classpath:META-INF/sbom/application.cdx.json") private val sbom: Resource,
    private val jsonMapper: JsonMapper,
) : DependencyLicenseService {

    private val sbomDependencyLicenses: List<DependencyLicenseDto> by lazy {
        if (!sbom.exists()) {
            return@lazy emptyList()
        }

        val bom = sbom.inputStream.use { jsonMapper.readValue<CycloneDxBom>(it) }

        bom.components.map { (val group, val name, val version, val licenses) ->
            DependencyLicenseDto(
                name = listOfNotNull(group, name).joinToString(":"),
                version = version,
                licenses = licenses.mapNotNull { choice ->
                    choice.expression?.let { DependencyLicenseDto.LicenseDto(it, null) }
                        ?: choice.license?.let { license ->
                            val url = license.url ?: license.id?.let { "https://spdx.org/licenses/$it.html" }
                            (license.id ?: license.name)?.let { DependencyLicenseDto.LicenseDto(it, url) }
                        }
                },
            )
        }.sortedBy { it.name }
    }

    override fun getDependencyLicenses(): List<DependencyLicenseDto> = sbomDependencyLicenses

    internal data class CycloneDxBom(val components: List<CycloneDxComponent> = emptyList())
    internal data class CycloneDxComponent(
        val group: String?,
        val name: String,
        val version: String?,
        val licenses: List<CycloneDxLicenseChoice> = emptyList(),
    )
    internal data class CycloneDxLicenseChoice(val license: CycloneDxLicense?, val expression: String?)
    internal data class CycloneDxLicense(val id: String?, val name: String?, val url: String?)
}
