package dev.zemco.schemalens.modeling.imports

internal const val MAX_IMPORTED_IDENTIFIER_BYTES = 30
internal const val MAX_IMPORTED_TYPE_NAME_LENGTH = 40
internal const val MAX_IMPORTED_PHYSICAL_TYPE_LENGTH = 38

internal fun String.importNameKey(): String = trim().uppercase()

internal fun fitIdentifier(name: String, reservedKeys: MutableSet<String>): String =
    fitName(name.trim(), reservedKeys, separator = "_") { it.toByteArray(Charsets.UTF_8).size <= MAX_IMPORTED_IDENTIFIER_BYTES }

internal fun fitTypeName(name: String, reservedKeys: MutableSet<String>): String =
    fitName(name.trim(), reservedKeys, separator = " ") { it.length <= MAX_IMPORTED_TYPE_NAME_LENGTH }

private fun fitName(name: String, reservedKeys: MutableSet<String>, separator: String, fits: (String) -> Boolean): String {
    var candidate = truncate(name, "", fits)
    var suffix = 2

    while (candidate.importNameKey() in reservedKeys) {
        candidate = truncate(name, "$separator$suffix", fits)
        suffix++
    }

    reservedKeys.add(candidate.importNameKey())
    return candidate
}

private fun truncate(name: String, suffix: String, fits: (String) -> Boolean): String {
    var base = name

    while (base.isNotEmpty() && !fits(base + suffix)) {
        base = base.dropLast(1)
    }

    return base.trimEnd() + suffix
}
