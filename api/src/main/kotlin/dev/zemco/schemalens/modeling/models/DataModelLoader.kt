package dev.zemco.schemalens.modeling.models

import dev.zemco.schemalens.ResourceNotFoundException
import dev.zemco.schemalens.modeling.lock.DataModelEditLockGuard
import dev.zemco.schemalens.modeling.nodes.DataModelNode
import jakarta.persistence.EntityManager
import jakarta.persistence.LockModeType
import jakarta.persistence.TypedQuery
import org.hibernate.Hibernate
import org.hibernate.jpa.HibernateHints
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Isolation
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import org.springframework.transaction.support.TransactionSynchronizationManager

enum class DataModelAccess {
    READ, // transaction must be SERIALIZABLE, so that Oracle answers all of its queries from one snapshot
    WRITE, // requires the edit lock of the model
}

@Component
@Transactional(propagation = Propagation.MANDATORY)
class DataModelLoader(
    private val entityManager: EntityManager,
    private val editLockGuard: DataModelEditLockGuard,
) {

    fun load(modelId: Long, access: DataModelAccess): DataModel {
        val lockMode = lockMode(access)

        // each service call starts from a database matching the model loaded by the previous calls
        if (!TransactionSynchronizationManager.isCurrentTransactionReadOnly()) {
            entityManager.flush()
        }

        val model = entityManager.find(DataModel::class.java, modelId, lockMode)
            ?: throw ResourceNotFoundException.withId("Data model", modelId)

        if (access == DataModelAccess.WRITE) {
            editLockGuard.requireHeld(modelId)
        }

        return model
    }

    fun loadTree(modelId: Long, access: DataModelAccess): DataModel {
        val model = load(modelId, access)

        if (model.isTreeLoaded()) {
            return model
        }

        fetchModel(
            """
            select m from DataModel m
            left join fetch m.dataTypes t
            left join fetch t.oracle
            left join fetch t.parameters
            where m.id = :id
            """,
            modelId,
        )

        fetchModel(
            """
            select m from DataModel m
            left join fetch m.nodes n
            left join fetch n.nodeFields f
            left join fetch f.typeParameters
            where m.id = :id
            """,
            modelId,
        )

        fetchModel(
            """
            select m from DataModel m
            left join fetch m.edges e
            left join fetch e.fields f
            left join fetch f.unifiedField
            where m.id = :id
            """,
            modelId,
        )

        query(
            """
            select n from DataModelNode n
            left join fetch n.unifiedFields u
            left join fetch u.members
            where n.modelId = :id
            """,
            DataModelNode::class.java,
        ).setParameter("id", modelId).resultList

        fetchModel(
            """
            select m from DataModel m
            left join fetch m.diagrams
            where m.id = :id
            """,
            modelId,
        )

        return model
    }

    private fun lockMode(access: DataModelAccess): LockModeType {
        if (!TransactionSynchronizationManager.isCurrentTransactionReadOnly()) {
            return LockModeType.PESSIMISTIC_WRITE
        }

        check(access == DataModelAccess.READ) {
            "Modifying a data model requires a read-write transaction"
        }
        check(TransactionSynchronizationManager.getCurrentTransactionIsolationLevel() == Isolation.SERIALIZABLE.value()) {
            "Reading a data model in a read-only transaction requires Isolation.SERIALIZABLE"
        }

        return LockModeType.NONE
    }

    private fun DataModel.isTreeLoaded(): Boolean =
        listOf(dataTypes, nodes, edges, diagrams).all(Hibernate::isInitialized)
            && nodes.all { Hibernate.isInitialized(it.nodeFields) && Hibernate.isInitialized(it.unifiedFields) }
            && edges.all { Hibernate.isInitialized(it.fields) }

    private fun fetchModel(query: String, modelId: Long) {
        query(query, DataModel::class.java)
            .setParameter("id", modelId)
            .resultList
    }

    // Oracle driver fetches 10 rows per round trip by default
    private fun <T> query(query: String, resultClass: Class<T>): TypedQuery<T> =
        entityManager.createQuery(query, resultClass)
            .setHint(HibernateHints.HINT_FETCH_SIZE, FETCH_SIZE)

    private companion object {
        const val FETCH_SIZE = 500
    }
}
