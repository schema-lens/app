package dev.zemco.schemalens.modeling.diagrams


interface DataModelDiagramService {
    fun getAllDiagrams(modelId: Long): List<DataModelDiagramSimpleDto>
    fun getDiagram(modelId: Long, diagramId: Long): DataModelDiagramDto
    fun createDiagram(modelId: Long, dto: DataModelDiagramInputDto): DataModelDiagramDto
    fun updateDiagram(modelId: Long, diagramId: Long, dto: DataModelDiagramInputDto): DataModelDiagramDto
    fun deleteDiagram(modelId: Long, diagramId: Long)
}
