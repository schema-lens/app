package dev.zemco.schemalens.help

data class FaqPostDto(
    val title: String,
    val answer: String,
)

data class DependencyLicenseDto(
    val name: String,
    val version: String?,
    val licenses: List<LicenseDto>,
    val text: String? = null,
) {
    data class LicenseDto(
        val name: String,
        val url: String?,
    )
}
