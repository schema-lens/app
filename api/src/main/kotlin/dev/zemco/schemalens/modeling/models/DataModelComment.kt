package dev.zemco.schemalens.modeling.models

const val DATA_MODEL_COMMENT_MAX_LENGTH = 1000

internal fun String?.normalizedComment(): String? = this?.trim()?.takeIf { it.isNotEmpty() }
