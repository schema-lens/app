package dev.zemco.schemalens.help

interface DependencyLicenseService {
    fun getDependencyLicenses(): List<DependencyLicenseDto>
}
