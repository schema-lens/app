package dev.zemco.schemalens.modeling.types

import com.fasterxml.jackson.annotation.JsonIgnore
import dev.zemco.schemalens.modeling.constraints.CHECK_PATTERN
import dev.zemco.schemalens.modeling.constraints.NAME_PATTERN_MAX_LENGTH
import dev.zemco.schemalens.validation.OnCreate
import dev.zemco.schemalens.validation.OnUpdate
import jakarta.validation.Valid
import jakarta.validation.constraints.AssertTrue
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Size

data class DataModelDataTypeParameterDto(
    @field:NotBlank(groups = [OnCreate::class, OnUpdate::class])
    val name: String,
) {
    companion object {
        fun from(parameter: DataModelDataTypeParameter): DataModelDataTypeParameterDto =
            DataModelDataTypeParameterDto(name = parameter.id.name)
    }
}

data class DataModelDataTypeMappingDto(
    @field:NotBlank(groups = [OnCreate::class, OnUpdate::class])
    val dbSystem: String,

    @field:NotBlank(groups = [OnCreate::class, OnUpdate::class])
    val physicalDataType: String,

    val checkConstraint: String? = null,

    @field:Size(max = NAME_PATTERN_MAX_LENGTH, groups = [OnCreate::class, OnUpdate::class])
    @field:Pattern(regexp = CHECK_PATTERN, groups = [OnCreate::class, OnUpdate::class])
    val checkConstraintNamePattern: String? = null,
) {
    companion object {
        fun from(oracle: DataModelDataTypeOracle): DataModelDataTypeMappingDto =
            DataModelDataTypeMappingDto(
                dbSystem = "oracle",
                physicalDataType = oracle.physical,
                checkConstraint = oracle.checkConstraint,
                checkConstraintNamePattern = oracle.checkConstraintNamePattern,
            )
    }

    @JsonIgnore
    @AssertTrue(groups = [OnCreate::class, OnUpdate::class])
    fun isCheckConstraintNamePatternPresent(): Boolean =
        checkConstraint.isNullOrBlank() || checkConstraintNamePattern != null
}

data class DataModelDataTypeInputDto(
    @field:NotBlank(groups = [OnCreate::class, OnUpdate::class])
    val name: String,
    val parameters: List<@Valid DataModelDataTypeParameterDto> = listOf(),
    val mappings: List<@Valid DataModelDataTypeMappingDto> = listOf(),
)

data class DataModelDataTypeDto(
    val typeId: Long,
    val name: String,
    val parameters: List<DataModelDataTypeParameterDto> = emptyList(),
    val mappings: List<DataModelDataTypeMappingDto> = emptyList(),
) {
    companion object {
        fun from(dataType: DataModelDataType): DataModelDataTypeDto {
            val parameters = dataType.parameters
                .map { parameter -> DataModelDataTypeParameterDto.from(parameter) }
                .sortedBy { dto -> dto.name }

            val mappings = dataType.oracle
                ?.let { oracle -> listOf(DataModelDataTypeMappingDto.from(oracle)) }
                ?: emptyList()

            return DataModelDataTypeDto(
                dataType.id!!,
                dataType.name,
                parameters,
                mappings,
            )
        }
    }
}
