package dev.zemco.schemalens.modeling.imports

import dev.zemco.schemalens.meta.spi.PhysicalDataTypeParser
import dev.zemco.schemalens.modeling.fields.DataModelFieldDataTypeParameterInputDto
import dev.zemco.schemalens.modeling.models.DataModel

interface DataModelImportTypeService {
    fun describePhysicalTypes(
        candidates: List<DataModelImportCandidateType>,
        structure: DataModelImportStructure,
        parser: PhysicalDataTypeParser,
    ): List<DataModelImportPhysicalTypeDto>

    fun resolveTypes(
        model: DataModel,
        structure: DataModelImportStructure,
        decisions: List<DataModelImportTypeDecisionDto>,
        parser: PhysicalDataTypeParser,
    ): Map<String, DataModelImportResolvedType>
}

data class DataModelImportCandidateType(
    val typeId: Long,
    val name: String,
    val physical: String?,
    val parameterNames: List<String>,
)

data class DataModelImportResolvedType(
    val typeId: Long,
    val parameters: List<DataModelFieldDataTypeParameterInputDto>,
)
