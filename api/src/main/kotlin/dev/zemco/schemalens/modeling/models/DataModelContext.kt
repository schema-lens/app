package dev.zemco.schemalens.modeling.models

import com.fasterxml.jackson.annotation.JsonCreator
import com.fasterxml.jackson.annotation.JsonValue

enum class DataModelContext(private val apiValue: String) {
    LOGICAL("logical"),
    ORACLE("oracle");

    @JsonValue
    fun toApiValue(): String = apiValue

    companion object {
        @JsonCreator
        @JvmStatic
        fun fromApiValue(value: String): DataModelContext =
            entries.find { it.apiValue == value.lowercase() }
                ?: throw IllegalArgumentException("Unknown data model context: '$value'")
    }
}
