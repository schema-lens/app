package dev.zemco.schemalens.modeling.models

import dev.zemco.schemalens.modeling.diagrams.DataModelDiagramSimpleDto
import dev.zemco.schemalens.modeling.edges.DataModelEdgeDto
import dev.zemco.schemalens.modeling.nodes.DataModelNodeDto
import dev.zemco.schemalens.modeling.types.DataModelDataTypeDto
import dev.zemco.schemalens.validation.OnCreate
import dev.zemco.schemalens.validation.OnUpdate
import jakarta.validation.constraints.NotBlank
import java.util.UUID

data class DataModelDto(
    val id: Long? = null,
    val name: String,
    val enabledContexts: DataModelEnabledContextsDto,
    val owner: String,
    val project: DataModelProjectDto?,
    val role: DataModelRole,
) {
    companion object {
        fun from(model: DataModel, role: DataModelRole): DataModelDto =
            DataModelDto(
                id = model.id,
                name = model.name,
                enabledContexts = DataModelEnabledContextsDto.from(model.enabledContexts),
                owner = model.owner.username,
                project = model.project?.let { DataModelProjectDto(id = it.uuid, name = it.name) },
                role = role,
            )

        fun from(entry: DataModelListEntry, role: DataModelRole): DataModelDto =
            DataModelDto(
                id = entry.id,
                name = entry.name,
                enabledContexts = DataModelEnabledContextsDto(oracleEnabled = entry.oracleEnabled),
                owner = entry.ownerUsername,
                project = entry.projectUuid?.let { DataModelProjectDto(id = it, name = entry.projectName!!) },
                role = role,
            )
    }
}

data class DataModelProjectDto(
    val id: UUID,
    val name: String,
)

data class DataModelEnabledContextsDto(
    val oracleEnabled: Boolean = true,
) {
    companion object {
        fun from(enabledContexts: DataModelEnabledContexts): DataModelEnabledContextsDto =
            DataModelEnabledContextsDto(
                oracleEnabled = enabledContexts.oracleEnabled,
            )
    }

    fun toEntity(): DataModelEnabledContexts =
        DataModelEnabledContexts(
            oracleEnabled = oracleEnabled,
        )
}


data class DataModelInputDto(
    @field:NotBlank(groups = [OnCreate::class, OnUpdate::class])
    val name: String,
    val enabledContexts: DataModelEnabledContextsDto = DataModelEnabledContextsDto(),
    val projectId: UUID? = null,
)

data class DataModelDetailsDto(
    val enabledContexts: DataModelEnabledContextsDto,
    val dataTypes: List<DataModelDataTypeDto>,
    val nodes: List<DataModelNodeDto>,
    val edges: List<DataModelEdgeDto>,
    val diagrams: List<DataModelDiagramSimpleDto>,
) {
    companion object {
        fun from(model: DataModel): DataModelDetailsDto =
            DataModelDetailsDto(
                enabledContexts = DataModelEnabledContextsDto.from(model.enabledContexts),
                dataTypes = model.dataTypes
                    .sortedBy { it.name }
                    .map { DataModelDataTypeDto.from(it) },
                nodes = model.nodes
                    .sortedBy { it.name }
                    .map { DataModelNodeDto.from(it) },
                edges = model.edges.map { DataModelEdgeDto.from(it) },
                diagrams = model.diagrams.map { DataModelDiagramSimpleDto.from(it) },
            )
    }
}

data class DataModelModificationDto(
    val updatedNodes: List<DataModelNodeDto> = listOf(),
    val updatedEdges: List<DataModelEdgeDto> = listOf(),
    val deletedNodeIds: List<Long> = listOf(),
    val deletedEdgeIds: List<Long> = listOf(),
    val visuallyStaleNodeIds: List<Long> = listOf(),
)
