package dev.zemco.schemalens.modeling.nodes

import dev.zemco.schemalens.modeling.fields.DataModelField
import dev.zemco.schemalens.modeling.fields.DataModelNodeField
import dev.zemco.schemalens.modeling.fields.DataModelUnifiedField
import dev.zemco.schemalens.modeling.models.DataModel
import jakarta.persistence.CascadeType
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.GeneratedValue
import jakarta.persistence.GenerationType
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.OneToMany
import jakarta.validation.constraints.NotBlank
import org.hibernate.annotations.OnDelete
import org.hibernate.annotations.OnDeleteAction

@Entity
class DataModelNode(
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "node_id")
    var id: Long? = null,

    @Column(name = "model_id", nullable = false)
    var modelId: Long,

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "model_id", nullable = false, insertable = false, updatable = false)
    var model: DataModel,

    @field:NotBlank
    @Column(nullable = false, length = 30)
    var name: String,

    @Column(name = "comment_text", length = 4000)
    var comment: String? = null,

    @Column(name = "primary_key_name", length = 128)
    var primaryKeyName: String? = null,

    @OneToMany(fetch = FetchType.LAZY, mappedBy = "node", orphanRemoval = true, cascade = [CascadeType.ALL])
    @OnDelete(action = OnDeleteAction.CASCADE)
    var nodeFields: MutableSet<DataModelNodeField> = mutableSetOf(),

    @OneToMany(fetch = FetchType.LAZY, mappedBy = "node", orphanRemoval = true, cascade = [CascadeType.ALL])
    @OnDelete(action = OnDeleteAction.CASCADE)
    var unifiedFields: MutableSet<DataModelUnifiedField> = mutableSetOf(),
)

internal fun DataModelNode.fieldsAwaitingInsert(): Sequence<DataModelField> =
    (unifiedFields.asSequence() + nodeFields.asSequence()).filter { it.id == null }
