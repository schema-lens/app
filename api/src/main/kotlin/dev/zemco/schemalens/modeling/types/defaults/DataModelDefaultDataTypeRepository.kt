package dev.zemco.schemalens.modeling.types.defaults

import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository

interface DataModelDefaultDataTypeRepository : JpaRepository<DataModelDefaultDataType, Long> {
    @EntityGraph(attributePaths = ["oracle", "parameters"])
    fun findAllWithDetailsBy(): List<DataModelDefaultDataType>

    fun existsByNameIgnoreCase(name: String): Boolean
    fun existsByNameIgnoreCaseAndIdNot(name: String, id: Long): Boolean
}
