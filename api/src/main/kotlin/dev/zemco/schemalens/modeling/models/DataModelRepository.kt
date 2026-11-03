package dev.zemco.schemalens.modeling.models

import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.EntityGraph

interface DataModelRepository : JpaRepository<DataModel, Long> {
    fun findAllByOwnerId(ownerId: Long): List<DataModel>

    @EntityGraph(attributePaths = [
        "dataTypes",
        "dataTypes.oracle",
        "dataTypes.parameters",
        "nodes",
        "nodes.nodeFields",
        "nodes.nodeFields.type",
        "nodes.nodeFields.type.parameters",
        "nodes.nodeFields.typeParameters",
        "nodes.unifiedFields",
        "nodes.unifiedFields.sourceNodeField",
        "nodes.unifiedFields.members",
        "edges",
        "edges.fields",
        "diagrams",
    ])
    fun findModelTreeById(id: Long): DataModel?

    @EntityGraph(attributePaths = [
        "dataTypes",
        "dataTypes.oracle",
        "dataTypes.parameters",
        "nodes",
        "nodes.nodeFields",
        "nodes.nodeFields.type",
        "nodes.nodeFields.type.parameters",
        "nodes.nodeFields.typeParameters",
        "nodes.unifiedFields",
        "nodes.unifiedFields.sourceNodeField",
        "nodes.unifiedFields.members",
        "edges",
        "edges.fields",
        "diagrams",
    ])
    fun findModelTreeByIdAndOwnerId(id: Long, ownerId: Long): DataModel?
}
