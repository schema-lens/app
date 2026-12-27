package dev.zemco.schemalens.admin

import com.fasterxml.jackson.annotation.JsonIgnore
import dev.zemco.schemalens.modeling.constraints.CHECK_PATTERN
import dev.zemco.schemalens.modeling.constraints.NAME_PATTERN_MAX_LENGTH
import dev.zemco.schemalens.modeling.types.DataModelDataTypeMappingDto
import dev.zemco.schemalens.modeling.types.DataModelDataTypeParameterDto
import jakarta.validation.Valid
import jakarta.validation.constraints.AssertTrue
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Size

data class AdminDataTypeParameterInputDto(
    @field:NotBlank
    @field:Size(max = 38)
    val name: String,
)

data class AdminDataTypeMappingInputDto(
    @field:Pattern(regexp = "(?i)oracle")
    val dbSystem: String,

    @field:NotBlank
    @field:Size(max = 38)
    val physicalDataType: String,

    val checkConstraint: String? = null,

    @field:Size(max = NAME_PATTERN_MAX_LENGTH)
    @field:Pattern(regexp = CHECK_PATTERN)
    val checkConstraintNamePattern: String? = null,
) {
    @JsonIgnore
    @AssertTrue
    fun isCheckConstraintNamePatternPresent(): Boolean =
        checkConstraint.isNullOrBlank() || checkConstraintNamePattern != null
}

data class AdminDataTypeInputDto(
    @field:NotBlank
    @field:Size(max = 40)
    val name: String,

    @field:Valid
    val parameters: List<AdminDataTypeParameterInputDto> = emptyList(),

    @field:Valid
    val mappings: List<AdminDataTypeMappingInputDto> = emptyList(),
)

data class AdminDataTypeDto(
    val typeId: Long,
    val name: String,
    val parameters: List<DataModelDataTypeParameterDto>,
    val mappings: List<DataModelDataTypeMappingDto>,
)
