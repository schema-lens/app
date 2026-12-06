package dev.zemco.schemalens.modeling.fields

import dev.zemco.schemalens.modeling.edges.DataModelEdge
import jakarta.persistence.Column
import jakarta.persistence.DiscriminatorValue
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import org.hibernate.annotations.OnDelete
import org.hibernate.annotations.OnDeleteAction

@Entity
@DiscriminatorValue("E")
@OnDelete(action = OnDeleteAction.CASCADE)
class DataModelEdgeField(
    id: Long? = null,

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "edge_id", nullable = false, updatable = false)
    private var edge: DataModelEdge,

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "source_node_field_id", nullable = false, updatable = false)
    var sourceNodeField: DataModelNodeField,

    storedParentFieldId: Long? = null,
    name: String,
    position: Short,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "unified_field_id")
    var unifiedField: DataModelUnifiedField? = null,
) : DataModelField(id, edge.toNodeId, edge.toNode, name, position) {

    // preserve id when deleting both fields in the same flush
    @Column(name = "parent_field_id", nullable = false)
    var storedParentFieldId: Long? = storedParentFieldId
        internal set
}
