package dev.zemco.schemalens.modeling.fields

internal fun String.fieldNameKey(): String = trim().uppercase()

internal fun validateFieldNames(fieldNames: List<String>) {
    val seen = mutableSetOf<String>()

    for (name in fieldNames) {
        val normalized = name.trim()

        if (normalized.isBlank() || normalized.toByteArray(Charsets.UTF_8).size > 30) {
            throw FieldNameInvalidException()
        }

        if (!seen.add(normalized.fieldNameKey())) {
            throw FieldNameNotUniqueException(normalized)
        }
    }
}

internal fun validateNodeFieldNames(
    directNames: List<String>,
    edgeFields: Collection<DataModelEdgeField>,
    unifiedFields: Collection<DataModelUnifiedField>,
) {
    validateFieldNames(directNames + edgeFields.map { it.name })

    val reservedEdgeFieldNames = edgeFields.mapNotNull { field ->
        field.name.takeUnless { it.fieldNameKey() == field.unifiedField?.name?.fieldNameKey() }
    }

    validateFieldNames(buildList {
        addAll(directNames)
        addAll(reservedEdgeFieldNames)
        unifiedFields.mapTo(this) { it.name }
    })
}
