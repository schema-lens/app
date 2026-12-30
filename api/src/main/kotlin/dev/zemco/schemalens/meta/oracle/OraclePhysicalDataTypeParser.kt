package dev.zemco.schemalens.meta.oracle

import dev.zemco.schemalens.meta.models.PhysicalDataTypeTemplate
import dev.zemco.schemalens.meta.spi.PhysicalDataTypeParser
import org.springframework.beans.factory.annotation.Qualifier
import org.springframework.stereotype.Component

@Component
@Qualifier("oracle")
class OraclePhysicalDataTypeParser : PhysicalDataTypeParser {

    override fun match(template: String, parameterNames: Collection<String>, physicalDataType: String): Map<String, String>? {
        val normalizedTemplate = normalize(template)
        val namesByToken = parameterNames.associateBy { "$PARAMETER_PREFIX${it.uppercase()}" }
        val tokens = namesByToken.keys.sortedByDescending { it.length }

        val pattern = StringBuilder("^")
        val literal = StringBuilder()
        val groupNames = mutableListOf<String>()
        var index = 0

        while (index < normalizedTemplate.length) {
            val token = tokens.firstOrNull { normalizedTemplate.startsWith(it, index) }

            if (token == null) {
                literal.append(normalizedTemplate[index++])
                continue
            }

            if (literal.isNotEmpty()) {
                pattern.append(Regex.escape(literal.toString()))
                literal.clear()
            }

            pattern.append(PARAMETER_VALUE_PATTERN)
            groupNames.add(namesByToken.getValue(token))
            index += token.length
        }

        if (literal.isNotEmpty()) {
            pattern.append(Regex.escape(literal.toString()))
        }

        val match = Regex(pattern.append('$').toString()).matchEntire(normalize(physicalDataType)) ?: return null
        val values = mutableMapOf<String, String>()

        groupNames.forEachIndexed { groupIndex, name ->
            val value = match.groupValues[groupIndex + 1]
            val previous = values.putIfAbsent(name, value)

            if (previous != null && previous != value) {
                return null
            }
        }

        return values
    }

    override fun deriveTemplate(physicalDataType: String): PhysicalDataTypeTemplate? {
        val trimmed = physicalDataType.trim().replace(WHITESPACE_REGEX, " ")
        val baseName = trimmed.substringBefore('(').trim().uppercase()
        val parameterNames = PARAMETER_NAMES.entries.firstOrNull { (prefix, _) -> baseName.startsWith(prefix) }?.value.orEmpty()
        val parameters = mutableListOf<PhysicalDataTypeTemplate.Parameter>()

        val template = ARGUMENTS_REGEX.replace(trimmed) { arguments ->
            val replaced = NUMBER_REGEX.replace(arguments.groupValues[1]) { number ->
                val name = parameterNames.getOrNull(parameters.size) ?: "p${parameters.size + 1}"
                parameters.add(PhysicalDataTypeTemplate.Parameter(name = name, value = number.value))
                "$PARAMETER_PREFIX$name"
            }
            "($replaced)"
        }

        if (parameters.isEmpty() || parameters.distinctBy { it.name }.size != parameters.size) {
            return null
        }

        return PhysicalDataTypeTemplate(template = template, parameters = parameters)
    }

    private fun normalize(physicalDataType: String): String {
        val normalized = physicalDataType.trim()
            .uppercase()
            .replace(WHITESPACE_REGEX, " ")
            .replace(PUNCTUATION_SPACING_REGEX, "$1")

        return INTEGER_ALIASES[normalized] ?: normalized
    }

    private companion object {
        private const val PARAMETER_PREFIX = "$"
        private const val PARAMETER_VALUE_PATTERN = """([^,()\s]+)"""

        private val WHITESPACE_REGEX = Regex("""\s+""")
        private val PUNCTUATION_SPACING_REGEX = Regex("""\s*([(),])\s*""")
        private val ARGUMENTS_REGEX = Regex("""\(([^()]*)\)""")
        private val NUMBER_REGEX = Regex("""-?\d+""")

        private val INTEGER_ALIASES = mapOf(
            "INTEGER" to "NUMBER(*,0)",
            "INT" to "NUMBER(*,0)",
            "SMALLINT" to "NUMBER(*,0)",
        )

        private val PARAMETER_NAMES = linkedMapOf(
            "NVARCHAR2" to listOf("length"),
            "VARCHAR2" to listOf("length"),
            "NCHAR" to listOf("length"),
            "CHAR" to listOf("length"),
            "NUMBER" to listOf("precision", "scale"),
            "FLOAT" to listOf("precision"),
            "UROWID" to listOf("length"),
            "RAW" to listOf("length"),
            "TIMESTAMP" to listOf("precision"),
            "INTERVAL YEAR" to listOf("precision"),
            "INTERVAL DAY" to listOf("precision", "fraction"),
        )
    }

}
