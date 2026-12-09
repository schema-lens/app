package dev.zemco.schemalens.modeling.nodes

import dev.zemco.schemalens.modeling.models.DATA_MODEL_COMMENT_MAX_LENGTH
import dev.zemco.schemalens.modeling.fields.DataModelEdgeFieldEditDto
import dev.zemco.schemalens.modeling.fields.DataModelFieldDto
import dev.zemco.schemalens.modeling.fields.DataModelFieldInputDto
import dev.zemco.schemalens.modeling.fields.DataModelUnifiedFieldDto
import dev.zemco.schemalens.modeling.fields.DataModelUnifiedFieldInputDto
import dev.zemco.schemalens.validation.OnCreate
import dev.zemco.schemalens.validation.OnUpdate
import jakarta.validation.Valid
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class DataModelNodeDto(
    val nodeId: Long,
    val name: String,
    val comment: String?,
    val fields: List<DataModelFieldDto>,
    val unifiedFields: List<DataModelUnifiedFieldDto>,
) {
    companion object {
        fun from(node: DataModelNode): DataModelNodeDto =
            DataModelNodeDto(
                nodeId = node.id!!,
                name = node.name,
                comment = node.comment,
                fields = node.nodeFields
                    .sortedBy { it.position }
                    .map { DataModelFieldDto.from(it) },
                unifiedFields = node.unifiedFields
                    .sortedBy { it.position }
                    .map { DataModelUnifiedFieldDto.from(it) },
            )
    }
}

data class DataModelNodeDefinitionInputDto(
    @field:NotBlank(groups = [OnCreate::class, OnUpdate::class])
    val name: String,
    @field:Size(max = DATA_MODEL_COMMENT_MAX_LENGTH, groups = [OnCreate::class, OnUpdate::class])
    val comment: String? = null,
    @field:Valid
    val fields: List<DataModelFieldInputDto>,
    @field:Size(max = 0, groups = [OnCreate::class])
    val edgeFields: List<DataModelEdgeFieldEditDto> = emptyList(),
    @field:Size(max = 0, groups = [OnCreate::class])
    val unifiedFields: List<DataModelUnifiedFieldInputDto>? = null,
)
