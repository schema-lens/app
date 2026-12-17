package dev.zemco.schemalens.help

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.springframework.core.io.ByteArrayResource
import org.springframework.core.io.ClassPathResource
import tools.jackson.databind.json.JsonMapper
import tools.jackson.module.kotlin.kotlinModule

class ApiDependencyLicenseServiceTest {

    private val jsonMapper = JsonMapper.builder()
        .addModule(kotlinModule())
        .build()

    @Test
    fun `when sbom is present, then components should be mapped to sorted dependency licenses`() {
        val sbom = ByteArrayResource(
            """
            {
              "bomFormat": "CycloneDX",
              "components": [
                {"group": "org.b", "name": "lib", "version": "2.0", "type": "library",
                 "licenses": [{"license": {"id": "MIT", "url": "https://mit"}}, {"license": {"name": "Custom"}}, {"license": {"id": "BSD-3-Clause"}}]},
                {"group": "org.a", "name": "lib", "version": "1.0",
                 "licenses": [{"expression": "Apache-2.0 OR EPL-2.0"}]},
                {"name": "nogroup"}
              ]
            }
            """.trimIndent().toByteArray()
        )

        val result = ApiDependencyLicenseService(sbom, jsonMapper).getDependencyLicenses()

        assertEquals(
            listOf(
                DependencyLicenseDto("nogroup", null, emptyList()),
                DependencyLicenseDto("org.a:lib", "1.0", listOf(DependencyLicenseDto.LicenseDto("Apache-2.0 OR EPL-2.0", null))),
                DependencyLicenseDto(
                    "org.b:lib",
                    "2.0",
                    listOf(
                        DependencyLicenseDto.LicenseDto("MIT", "https://mit"),
                        DependencyLicenseDto.LicenseDto("Custom", null),
                        DependencyLicenseDto.LicenseDto("BSD-3-Clause", "https://spdx.org/licenses/BSD-3-Clause.html"),
                    ),
                ),
            ),
            result,
        )
    }

    @Test
    fun `when sbom is missing, then empty list should be returned`() {
        val result = ApiDependencyLicenseService(ClassPathResource("missing.cdx.json"), jsonMapper).getDependencyLicenses()
        assertEquals(emptyList<DependencyLicenseDto>(), result)
    }

}
