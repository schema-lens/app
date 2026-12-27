package dev.zemco.schemalens.modeling.types

import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class DataModelDataTypeOracleServiceImpl : DataModelDataTypeOracleService {

    @Transactional
    override fun syncOracle(dataType: DataModelDataType, mappings: List<DataModelDataTypeMappingDto>) {
        val requestedMapping = findRequestedOracleMapping(mappings) ?: run {
            dataType.oracle = null
            return
        }

        val physical = normalizePhysicalDataType(requestedMapping)
        val oracleMapping = dataType.oracle ?: DataModelDataTypeOracle(dataType = dataType, physical = physical)
        oracleMapping.physical = physical
        oracleMapping.checkConstraint = requestedMapping.checkConstraint?.trim()?.ifEmpty { null }
        oracleMapping.checkConstraintNamePattern = requestedMapping.checkConstraintNamePattern
        dataType.oracle = oracleMapping
    }

    private fun findRequestedOracleMapping(mappings: List<DataModelDataTypeMappingDto>): DataModelDataTypeMappingDto? {
        val oracleMappings = mappings.filter {
            it.dbSystem.trim().equals(ORACLE_DB_SYSTEM, ignoreCase = true)
        }

        if (oracleMappings.size > 1) {
            throw DataTypeMappingExistsException(ORACLE_DB_SYSTEM)
        }

        return oracleMappings.firstOrNull()
    }

    private fun normalizePhysicalDataType(mapping: DataModelDataTypeMappingDto): String {
        val physical = mapping.physicalDataType.trim()

        if (physical.isBlank()) {
            throw IllegalArgumentException("Oracle physical data type cannot be blank")
        }

        return physical
    }

    private companion object {
        const val ORACLE_DB_SYSTEM = "oracle"
    }
}
