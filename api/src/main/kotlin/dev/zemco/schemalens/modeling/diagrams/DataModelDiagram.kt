package dev.zemco.schemalens.modeling.diagrams

import dev.zemco.schemalens.modeling.models.DataModel
import jakarta.persistence.CascadeType
import jakarta.persistence.Column
import jakarta.persistence.Convert
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.OneToMany
import jakarta.validation.constraints.NotBlank
import org.hibernate.Hibernate
import org.hibernate.annotations.OnDelete
import org.hibernate.annotations.OnDeleteAction

@Entity
class DataModelDiagram(
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    var id: Long? = null,

    @Column(name = "model_id", nullable = false)
    var modelId: Long,

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "model_id", nullable = false, insertable = false, updatable = false)
    var model: DataModel,

    @field:NotBlank
    @Column(nullable = false, length = 64)
    var name: String,

    @Column(nullable = false)
    @Convert(converter = DataModelDiagramTypeConverter::class)
    var type: DataModelDiagramType = DataModelDiagramType.LOGICAL,

    @OneToMany(mappedBy = "diagram", cascade = [CascadeType.ALL], orphanRemoval = true, fetch = FetchType.LAZY)
    @OnDelete(action = OnDeleteAction.CASCADE)
    var nodes: MutableSet<DataModelDiagramNode> = mutableSetOf(),

    @OneToMany(mappedBy = "diagram", cascade = [CascadeType.ALL], orphanRemoval = true, fetch = FetchType.LAZY)
    @OnDelete(action = OnDeleteAction.CASCADE)
    var edges: MutableSet<DataModelDiagramEdge> = mutableSetOf(),
)

internal fun DataModel.removeNodesFromLoadedDiagrams(nodeIds: Collection<Long>): List<DataModelDiagramNode> =
    removeFromLoadedDiagrams(DataModelDiagram::nodes) { it.id.nodeId in nodeIds }

internal fun DataModel.removeEdgesFromLoadedDiagrams(edgeIds: Collection<Long>): List<DataModelDiagramEdge> =
    removeFromLoadedDiagrams(DataModelDiagram::edges) { it.id.edgeId in edgeIds }

private fun <T> DataModel.removeFromLoadedDiagrams(
    entries: (DataModelDiagram) -> MutableSet<T>,
    predicate: (T) -> Boolean,
): List<T> {
    if (!Hibernate.isInitialized(diagrams)) {
        return emptyList()
    }

    return diagrams.map(entries).filter(Hibernate::isInitialized).flatMap { diagramEntries ->
        diagramEntries.filter(predicate).also { diagramEntries.removeAll(it.toSet()) }
    }
}
