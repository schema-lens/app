package dev.zemco.schemalens.modeling.lock

import org.springframework.data.jpa.repository.JpaRepository

interface DataModelEditLockRepository : JpaRepository<DataModelEditLock, Long>
