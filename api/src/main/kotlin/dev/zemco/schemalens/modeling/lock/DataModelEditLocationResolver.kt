package dev.zemco.schemalens.modeling.lock

import jakarta.persistence.EntityManager
import org.springframework.stereotype.Component

@Component
class DataModelEditLocationResolver(
    private val entityManager: EntityManager,
) {
    fun resolveName(modelId: Long, type: DataModelEditLocationType, id: Long?): String? {
        val query = when (type) {
            DataModelEditLocationType.DIAGRAM ->
                "select d.name from DataModelDiagram d where d.id = :id and d.modelId = :modelId"
            DataModelEditLocationType.NODE ->
                "select n.name from DataModelNode n where n.id = :id and n.modelId = :modelId"
            DataModelEditLocationType.EDGE ->
                "select concat(f.name, ' → ', t.name) from DataModelEdge e join e.fromNode f join e.toNode t where e.id = :id and e.modelId = :modelId"
            DataModelEditLocationType.DATA_TYPE ->
                "select d.name from DataModelDataType d where d.id = :id and d.modelId = :modelId"
            DataModelEditLocationType.PROPERTIES -> return null
        }

        return entityManager.createQuery(query, String::class.java)
            .setParameter("id", id ?: return null)
            .setParameter("modelId", modelId)
            .resultList
            .firstOrNull()
    }
}
