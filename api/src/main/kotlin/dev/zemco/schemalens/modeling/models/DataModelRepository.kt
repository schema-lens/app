package dev.zemco.schemalens.modeling.models

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query

interface DataModelRepository : JpaRepository<DataModel, Long> {
    fun countByOwnerId(ownerId: Long): Long
    fun findAllByOwnerId(ownerId: Long): List<DataModel>
    fun existsByIdAndOwnerId(id: Long, ownerId: Long): Boolean

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from DataModel m where m.id = ?1")
    fun bulkDeleteById(id: Long): Int
}
