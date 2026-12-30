package dev.zemco.schemalens.meta.models

data class PhysicalDataTypeTemplate(
    val template: String,
    val parameters: List<Parameter>,
) {
    data class Parameter(
        val name: String,
        val value: String,
    )
}
