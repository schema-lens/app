package dev.zemco.schemalens.modeling.constraints

const val DATA_MODEL_CONSTRAINT_NAME_MAX_LENGTH = 128

internal fun String?.normalizedConstraintName(): String? = this?.trim()?.takeIf { it.isNotEmpty() }
