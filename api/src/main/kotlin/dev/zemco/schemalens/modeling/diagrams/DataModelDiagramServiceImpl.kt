package dev.zemco.schemalens.modeling.diagrams

import dev.zemco.schemalens.modeling.models.DataModel
import dev.zemco.schemalens.modeling.models.DataModelAccess
import dev.zemco.schemalens.modeling.models.DataModelLoader
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Isolation
import org.springframework.transaction.annotation.Transactional

@Service
class DataModelDiagramServiceImpl(
    private val modelLoader: DataModelLoader,
    private val diagramRepository: DataModelDiagramRepository,
) : DataModelDiagramService {

    @Transactional(readOnly = true, isolation = Isolation.SERIALIZABLE)
    override fun getAllDiagrams(modelId: Long): List<DataModelDiagramSimpleDto> =
        modelLoader.load(modelId, DataModelAccess.READ).diagrams
            .map { DataModelDiagramSimpleDto.from(it) }
            .sortedBy { it.name }

    @Transactional(readOnly = true, isolation = Isolation.SERIALIZABLE)
    override fun getDiagram(modelId: Long, diagramId: Long): DataModelDiagramDto {
        val model = modelLoader.load(modelId, DataModelAccess.READ)
        return DataModelDiagramDto.from(model.findDiagram(diagramId))
    }

    @Transactional
    override fun createDiagram(modelId: Long, dto: DataModelDiagramInputDto): DataModelDiagramDto {
        val model = modelLoader.load(modelId, DataModelAccess.WRITE)
        val diagram = DataModelDiagram(
            modelId = model.id!!,
            model = model,
            name = dto.name,
            type = dto.type,
        )

        syncNodes(diagram, model, dto)
        syncEdges(diagram, model, dto)

        val saved = diagramRepository.save(diagram)
        model.diagrams.add(saved)

        return DataModelDiagramDto.from(saved)
    }

    @Transactional
    override fun updateDiagram(modelId: Long, diagramId: Long, dto: DataModelDiagramInputDto): DataModelDiagramDto {
        val model = modelLoader.load(modelId, DataModelAccess.WRITE)
        val diagram = model.findDiagram(diagramId).apply {
            name = dto.name
            type = dto.type
        }

        syncNodes(diagram, model, dto)
        syncEdges(diagram, model, dto)

        return DataModelDiagramDto.from(diagram)
    }

    @Transactional
    override fun deleteDiagram(modelId: Long, diagramId: Long) {
        val model = modelLoader.load(modelId, DataModelAccess.WRITE)
        val diagram = model.findDiagram(diagramId)

        model.diagrams.remove(diagram)
        diagramRepository.delete(diagram)
    }

    private fun syncNodes(diagram: DataModelDiagram, model: DataModel, dto: DataModelDiagramInputDto) {
        val existingByNodeId = diagram.nodes.associateBy { it.id.nodeId }
        val requested = dto.nodes.associateBy { it.nodeId }.values.map {
            val node = model.findNode(it.nodeId)

            existingByNodeId[node.id]?.apply {
                x = it.x
                y = it.y
                width = it.width
                height = it.height
            } ?: DataModelDiagramNode(
                id = DataModelDiagramNode.Id(diagramId = diagram.id ?: 0L, nodeId = node.id!!),
                diagram = diagram,
                node = node,
                x = it.x,
                y = it.y,
                width = it.width,
                height = it.height,
            )
        }

        diagram.nodes.retainAll(requested.toSet())
        diagram.nodes.addAll(requested)
    }

    private fun syncEdges(diagram: DataModelDiagram, model: DataModel, dto: DataModelDiagramInputDto) {
        val existingByEdgeId = diagram.edges.associateBy { it.id.edgeId }
        val requested = dto.edges.associateBy { it.edgeId }.values.map {
            val edge = model.findEdge(it.edgeId)
            val points = it.points.map(DataModelDiagramEdgePointDto::toEntity)

            existingByEdgeId[edge.id]?.apply {
                this.points = points
            } ?: DataModelDiagramEdge(
                id = DataModelDiagramEdge.Id(diagramId = diagram.id ?: 0L, edgeId = edge.id!!),
                diagram = diagram,
                edge = edge,
                points = points,
            )
        }

        diagram.edges.retainAll(requested.toSet())
        diagram.edges.addAll(requested)
    }
}
