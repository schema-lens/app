package dev.zemco.schemalens.modeling.edges

import dev.zemco.schemalens.modeling.fields.DataModelEdgeField
import dev.zemco.schemalens.modeling.fields.DataModelField
import jakarta.persistence.EntityManager
import org.springframework.stereotype.Service

@Service
class DataModelEdgeWriteServiceImpl(
    private val entityManager: EntityManager,
    private val edgeRepository: DataModelEdgeRepository,
) : DataModelEdgeWriteService {

    override fun persistAndMapEdges(
        edges: List<DataModelEdge>,
        parentChanges: Map<DataModelEdgeField, DataModelField>,
    ): List<DataModelEdgeDto> {
        if (edges.isEmpty()) {
            return emptyList()
        }

        for ((field, parent) in parentChanges) {
            persistFieldWithParent(field, parent, parentChanges)
        }

        val persistedById = edgeRepository.saveAll(edges).associateBy { it.id!! }
        return edges.map { DataModelEdgeDto.from(persistedById.getValue(it.id!!)) }
    }

    private fun persistFieldWithParent(
        field: DataModelEdgeField,
        parent: DataModelField,
        parentChanges: Map<DataModelEdgeField, DataModelField>,
    ) {
        if (parent is DataModelEdgeField && parent.id == null) {
            persistFieldWithParent(parent, parentChanges.getValue(parent), parentChanges)
        }

        field.storedParentFieldId = checkNotNull(parent.id) {
            "Parent field must be persisted before its dependent edge field"
        }
        if (field.id == null) {
            entityManager.persist(field)
        }
    }
}
