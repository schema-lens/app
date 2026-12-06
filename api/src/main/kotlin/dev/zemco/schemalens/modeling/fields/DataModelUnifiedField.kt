package dev.zemco.schemalens.modeling.fields

import dev.zemco.schemalens.modeling.nodes.DataModelNode
import jakarta.persistence.DiscriminatorValue
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.OneToMany
import org.hibernate.annotations.OnDelete
import org.hibernate.annotations.OnDeleteAction

@Entity
@DiscriminatorValue("U")
@OnDelete(action = OnDeleteAction.CASCADE)
class DataModelUnifiedField(
    id: Long? = null,
    nodeId: Long,
    node: DataModelNode,
    name: String,
    position: Short,

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "source_node_field_id", nullable = false, updatable = false)
    var sourceNodeField: DataModelNodeField,

    @OneToMany(fetch = FetchType.LAZY, mappedBy = "unifiedField")
    var members: MutableSet<DataModelEdgeField> = mutableSetOf(),
) : DataModelField(id, nodeId, node, name, position)
