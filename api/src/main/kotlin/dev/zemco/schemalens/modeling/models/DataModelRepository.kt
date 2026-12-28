package dev.zemco.schemalens.modeling.models

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query

interface DataModelRepository : JpaRepository<DataModel, Long> {
    fun countByOwnerId(ownerId: Long): Long

    @Query("""
        select new dev.zemco.schemalens.modeling.models.DataModelListEntry(
            m.id, m.name, m.enabledContexts.oracleEnabled, m.ownerId, o.username, p.uuid, p.name, p.ownerId, pc.role
        )
        from DataModel m
            join m.owner o
            left join m.project p
            left join ProjectCollaborator pc on (pc.id.projectId = p.id and pc.id.userId = :userId)
        where m.ownerId = :userId or p.ownerId = :userId or pc.id.userId = :userId
        order by m.id
    """)
    fun findAllAccessibleBy(userId: Long): List<DataModelListEntry>

    @Query("""
        select new dev.zemco.schemalens.modeling.models.DataModelAccessInfo(m.ownerId, p.ownerId, pc.role)
        from DataModel m
            left join m.project p
            left join ProjectCollaborator pc on (pc.id.projectId = p.id and pc.id.userId = :userId)
        where m.id = :modelId
    """)
    fun findAccessInfo(modelId: Long, userId: Long): DataModelAccessInfo?

    @Modifying
    @Query("update DataModel m set m.projectId = null where m.projectId = :projectId and m.ownerId = :ownerId")
    fun removeFromProject(projectId: Long, ownerId: Long): Int

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from DataModel m where m.id = ?1")
    fun bulkDeleteById(id: Long): Int
}
