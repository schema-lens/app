package dev.zemco.schemalens.modeling.edges

import dev.zemco.schemalens.modeling.constraints.DATA_MODEL_CONSTRAINT_NAME_MAX_LENGTH
import dev.zemco.schemalens.modeling.models.DATA_MODEL_COMMENT_MAX_LENGTH
import dev.zemco.schemalens.modeling.fields.DataModelEdgeFieldDto
import dev.zemco.schemalens.validation.OnCreate
import dev.zemco.schemalens.validation.OnUpdate
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Null
import jakarta.validation.constraints.Size

data class DataModelEdgeDto(
    var edgeId: Long? = null,
    var modelId: Long,
    var fromNodeId: Long,
    var toNodeId: Long,
    var type: DataModelEdgeType,
    var isMandatory: Boolean,
    var isIdentifying: Boolean,
    val comment: String?,
    val foreignKeyName: String?,
    val uniqueName: String?,
    val fields: List<DataModelEdgeFieldDto>,
) {
    companion object {
        fun from(edge: DataModelEdge): DataModelEdgeDto =
            DataModelEdgeDto(
                edgeId = edge.id!!,
                modelId = edge.modelId,
                fromNodeId = edge.fromNodeId,
                toNodeId = edge.toNodeId,
                type = edge.type,
                isMandatory = edge.isMandatory,
                isIdentifying = edge.isIdentifying,
                comment = edge.comment,
                foreignKeyName = edge.foreignKeyName,
                uniqueName = edge.uniqueName,
                fields = edge.fields
                    .sortedBy { it.position }
                    .map {
                        DataModelEdgeFieldDto(
                            fieldId = it.id!!,
                            sourceNodeFieldId = it.sourceNodeField.id!!,
                            parentFieldId = it.storedParentFieldId!!,
                            name = it.name,
                            position = it.position,
                        )
                    },
            )
    }
}

data class DataModelEdgeConstraintNamesDto(
    val edgeId: Long,
    @field:Size(max = DATA_MODEL_CONSTRAINT_NAME_MAX_LENGTH, groups = [OnCreate::class, OnUpdate::class])
    val foreignKeyName: String? = null,
    @field:Size(max = DATA_MODEL_CONSTRAINT_NAME_MAX_LENGTH, groups = [OnCreate::class, OnUpdate::class])
    val uniqueName: String? = null,
)

data class DataModelEdgeInputDto(
    var fromNodeId: Long,
    var toNodeId: Long,
    var type: DataModelEdgeType,
    var isMandatory: Boolean,
    var isIdentifying: Boolean,
    @field:Size(max = DATA_MODEL_COMMENT_MAX_LENGTH, groups = [OnCreate::class, OnUpdate::class])
    val comment: String? = null,
    @field:Size(max = DATA_MODEL_CONSTRAINT_NAME_MAX_LENGTH, groups = [OnCreate::class, OnUpdate::class])
    val foreignKeyName: String? = null,
    @field:Size(max = DATA_MODEL_CONSTRAINT_NAME_MAX_LENGTH, groups = [OnCreate::class, OnUpdate::class])
    val uniqueName: String? = null,
    @field:Null(groups = [OnCreate::class])
    @field:NotNull(groups = [OnUpdate::class])
    val fields: List<DataModelEdgeFieldDto>? = null,
)
