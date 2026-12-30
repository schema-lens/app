package dev.zemco.schemalens.meta.spi

import dev.zemco.schemalens.meta.models.PhysicalDataTypeTemplate

interface PhysicalDataTypeParser {
    fun match(template: String, parameterNames: Collection<String>, physicalDataType: String): Map<String, String>?
    fun deriveTemplate(physicalDataType: String): PhysicalDataTypeTemplate?
}
