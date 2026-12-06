package dev.zemco.schemalens.modeling.diagrams

import org.springframework.data.jpa.repository.JpaRepository

interface DataModelDiagramRepository : JpaRepository<DataModelDiagram, Long>
