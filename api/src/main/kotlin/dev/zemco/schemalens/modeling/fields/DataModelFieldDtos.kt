package dev.zemco.schemalens.modeling.fields

import dev.zemco.schemalens.modeling.constraints.DATA_MODEL_CONSTRAINT_NAME_MAX_LENGTH
import dev.zemco.schemalens.modeling.models.DATA_MODEL_COMMENT_MAX_LENGTH
import dev.zemco.schemalens.validation.OnCreate
import dev.zemco.schemalens.validation.OnUpdate
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class DataModelFieldDataTypeParameterInputDto(
    @field:NotBlank
    val name: String,
    val value: String? = null,
)

data class DataModelFieldDataTypeParameterDto(
    val name: String,
    val value: String? = null,
)

data class DataModelFieldInputDto(
    val fieldId: Long? = null,
    val name: String,
    val typeId: Long,
    val isPrimaryKey: Boolean,
    val isNullable: Boolean,
    val position: Short,
    val typeParameters: List<DataModelFieldDataTypeParameterInputDto>? = null,
    @field:Size(max = DATA_MODEL_COMMENT_MAX_LENGTH, groups = [OnCreate::class, OnUpdate::class])
    val comment: String? = null,
    @field:Size(max = DATA_MODEL_CONSTRAINT_NAME_MAX_LENGTH, groups = [OnCreate::class, OnUpdate::class])
    val checkName: String? = null,
)

data class DataModelFieldDto(
    val fieldId: Long? = null,
    val name: String,
    val typeId: Long,
    val isPrimaryKey: Boolean = false,
    val isNullable: Boolean = true,
    val position: Short,
    val typeParameters: List<DataModelFieldDataTypeParameterDto> = emptyList(),
    val comment: String? = null,
    val checkName: String? = null,
) {
    companion object {
        fun from(field: DataModelNodeField): DataModelFieldDto {
            val parameters = field.type.parameters
            val typeParameters = if (parameters.isNotEmpty()) {
                val valuesByName = field.typeParameters.associateBy { it.id.name }
                parameters
                    .map { parameter ->
                        DataModelFieldDataTypeParameterDto(
                            name = parameter.id.name,
                            value = valuesByName[parameter.id.name]?.value,
                        )
                    }
                    .sortedBy { dto -> dto.name }
            } else emptyList()

            return DataModelFieldDto(
                fieldId = field.id,
                name = field.name,
                typeId = field.typeId,
                isPrimaryKey = field.isPrimaryKey,
                isNullable = field.isNullable,
                position = field.position,
                typeParameters = typeParameters,
                comment = field.comment,
                checkName = field.checkName,
            )
        }
    }
}

data class DataModelEdgeFieldDto(
    val fieldId: Long,
    val sourceNodeFieldId: Long,
    val parentFieldId: Long,
    val name: String,
    val position: Short,
)

data class DataModelUnifiedFieldDto(
    val fieldId: Long,
    val sourceNodeFieldId: Long,
    val name: String,
    val position: Short,
    val memberFieldIds: List<Long>,
) {
    companion object {
        fun from(field: DataModelUnifiedField): DataModelUnifiedFieldDto =
            DataModelUnifiedFieldDto(
                fieldId = field.id!!,
                sourceNodeFieldId = field.sourceNodeField.id!!,
                name = field.name,
                position = field.position,
                memberFieldIds = field.members.map { it.id!! }.sorted(),
            )
    }
}

data class DataModelUnifiedFieldInputDto(
    val fieldId: Long? = null,
    val sourceNodeFieldId: Long,
    val name: String,
    val position: Short,
    val memberFieldIds: List<Long>,
)

data class DataModelEdgeFieldEditDto(
    val fieldId: Long,
    val name: String,
    val position: Short,
)
