package dev.zemco.schemalens.modeling.imports

import jakarta.validation.Valid
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotEmpty
import org.hibernate.validator.constraints.Length

data class DataModelImportTablesInputDto(
    @field:NotEmpty
    val tableNames: List<@NotBlank String>,
)

data class DataModelImportInputDto(
    @field:NotBlank
    @field:Length(max = 64)
    val name: String,
    @field:NotEmpty
    val tableNames: List<@NotBlank String>,
    @field:Valid
    val typeDecisions: List<DataModelImportTypeDecisionDto> = emptyList(),
)

enum class DataModelImportTypeAction {
    EXISTING,
    CREATE_EXACT,
    CREATE_PARAMETERIZED,
}

data class DataModelImportTypeDecisionDto(
    @field:NotBlank
    val physicalType: String,
    val action: DataModelImportTypeAction,
    val typeId: Long? = null,
    val newTypeName: String? = null,
)

data class DataModelImportPreviewDto(
    val tables: List<DataModelImportTableDto>,
    val physicalTypes: List<DataModelImportPhysicalTypeDto>,
    val dataTypes: List<DataModelImportDataTypeDto>,
    val warnings: List<DataModelImportWarningDto>,
)

data class DataModelImportDataTypeDto(
    val typeId: Long,
    val name: String,
    val physicalType: String?,
)

data class DataModelImportTableDto(
    val tableName: String,
)

data class DataModelImportPhysicalTypeDto(
    val physicalType: String,
    val columnCount: Int,
    val exactAvailable: Boolean,
    val familyTemplate: String?,
    val matchingTypeIds: List<Long>,
)

enum class DataModelImportWarningCode {
    NAME_SHORTENED,
    RELATIONSHIP_OUTSIDE_SELECTION,
    RELATIONSHIP_NOT_PRIMARY_KEY,
    RELATIONSHIP_PARTIAL_PRIMARY_KEY,
    RELATIONSHIP_IDENTIFYING_CYCLE,
    RELATIONSHIP_OVERLAPPING_COLUMNS,
    RELATIONSHIP_SELF_MANDATORY,
    COLUMN_NULLABILITY_CHANGED,
    COLUMN_TYPE_CHANGED,
}

data class DataModelImportWarningDto(
    val code: DataModelImportWarningCode,
    val tableName: String? = null,
    val subject: String? = null,
    val detail: String? = null,
)

data class DataModelImportResultDto(
    val modelId: Long,
    val createdNodeIds: List<Long>,
)
