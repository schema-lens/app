package dev.zemco.schemalens.modeling.imports

import dev.zemco.schemalens.meta.models.PhysicalDataTypeTemplate
import dev.zemco.schemalens.meta.spi.PhysicalDataTypeParser
import dev.zemco.schemalens.modeling.fields.DataModelFieldDataTypeParameterInputDto
import dev.zemco.schemalens.modeling.models.DataModel
import dev.zemco.schemalens.modeling.types.DataModelDataTypeInputDto
import dev.zemco.schemalens.modeling.types.DataModelDataTypeMappingDto
import dev.zemco.schemalens.modeling.types.DataModelDataTypeParameterDto
import dev.zemco.schemalens.modeling.types.DataModelDataTypeService
import org.springframework.stereotype.Service

@Service
class DataModelImportTypeServiceImpl(
    private val dataTypeService: DataModelDataTypeService,
) : DataModelImportTypeService {

    override fun describePhysicalTypes(
        candidates: List<DataModelImportCandidateType>,
        structure: DataModelImportStructure,
        parser: PhysicalDataTypeParser,
    ): List<DataModelImportPhysicalTypeDto> =
        structure.directColumns()
            .groupBy { it.type }
            .toSortedMap()
            .map { (physicalType, columns) ->
                val family = deriveFamily(physicalType, parser)

                DataModelImportPhysicalTypeDto(
                    physicalType = physicalType,
                    columnCount = columns.size,
                    exactAvailable = physicalType.length <= MAX_IMPORTED_PHYSICAL_TYPE_LENGTH,
                    familyTemplate = family?.template,
                    matchingTypeIds = findMatchingTypes(candidates, physicalType, parser).map { it.typeId },
                )
            }

    override fun resolveTypes(
        model: DataModel,
        structure: DataModelImportStructure,
        decisions: List<DataModelImportTypeDecisionDto>,
        parser: PhysicalDataTypeParser,
    ): Map<String, DataModelImportResolvedType> {
        val decisionsByType = decisions.associateBy { it.physicalType.trim() }
        val usedTypes = structure.directColumns().map { it.type }.toSortedSet()
        val existingTypeNames = model.dataTypes.map { it.name.importNameKey() }.toSet()
        val reservedTypeNames = existingTypeNames.toMutableSet()
        val createdTypeIdsByKey = linkedMapOf<String, Long>()

        fun chosenName(decision: DataModelImportTypeDecisionDto, physicalType: String): String? =
            decision.newTypeName.normalizedTypeName()?.also { name ->
                if (name.importNameKey() in existingTypeNames) {
                    throw DataModelImportTypeDecisionInvalidException(physicalType, "data type '$name' already exists")
                }
            }

        fun createType(key: String, name: String, physical: String, parameterNames: List<String>): Long =
            createdTypeIdsByKey.getOrPut(key) {
                val created = dataTypeService.createDataType(
                    model.id!!,
                    DataModelDataTypeInputDto(
                        name = fitTypeName(name, reservedTypeNames),
                        parameters = parameterNames.map { DataModelDataTypeParameterDto(name = it) },
                        mappings = listOf(DataModelDataTypeMappingDto(dbSystem = ORACLE_DB_SYSTEM, physicalDataType = physical)),
                    ),
                )
                created.typeId
            }

        fun createExact(decision: DataModelImportTypeDecisionDto, physicalType: String): DataModelImportResolvedType {
            if (physicalType.length > MAX_IMPORTED_PHYSICAL_TYPE_LENGTH) {
                throw DataModelImportTypeDecisionInvalidException(physicalType, "physical data type is too long for a new data type")
            }

            val name = chosenName(decision, physicalType) ?: physicalType
            val typeId = createType("E|${physicalType.uppercase()}|${name.importNameKey()}", name, physicalType, emptyList())
            return DataModelImportResolvedType(typeId = typeId, parameters = emptyList())
        }

        val types = usedTypes.associateWith { physicalType ->
            val decision = decisionsByType[physicalType] ?: throw DataModelImportTypeDecisionMissingException(physicalType)

            when (decision.action) {
                DataModelImportTypeAction.EXISTING ->
                    resolveExisting(model, decision, physicalType, parser)

                DataModelImportTypeAction.CREATE_EXACT ->
                    createExact(decision, physicalType)

                DataModelImportTypeAction.CREATE_PARAMETERIZED -> {
                    val family = deriveFamily(physicalType, parser) ?: return@associateWith createExact(decision, physicalType)
                    val name = chosenName(decision, physicalType) ?: family.defaultTypeName()
                    val typeId = createType(
                        "P|${family.template.uppercase()}|${name.importNameKey()}",
                        name,
                        family.template,
                        family.parameters.map { it.name },
                    )

                    DataModelImportResolvedType(
                        typeId = typeId,
                        parameters = family.parameters.map { DataModelFieldDataTypeParameterInputDto(name = it.name, value = it.value) },
                    )
                }
            }
        }

        return types
    }

    private fun resolveExisting(
        model: DataModel,
        decision: DataModelImportTypeDecisionDto,
        physicalType: String,
        parser: PhysicalDataTypeParser,
    ): DataModelImportResolvedType {
        val typeId = decision.typeId ?: throw DataModelImportTypeDecisionInvalidException(physicalType, "no data type was selected")
        val dataType = model.findDataTypeOrNull(typeId)
            ?: throw DataModelImportTypeDecisionInvalidException(physicalType, "data type '$typeId' does not exist in the model")

        val values = matchType(dataType.oracle?.physical, dataType.parameters.map { it.id.name }, physicalType, parser)

        return DataModelImportResolvedType(
            typeId = typeId,
            parameters = dataType.parameters
                .map { it.id.name }
                .sorted()
                .map { name -> DataModelFieldDataTypeParameterInputDto(name = name, value = values?.get(name)) },
        )
    }

    private fun findMatchingTypes(
        candidates: List<DataModelImportCandidateType>,
        physicalType: String,
        parser: PhysicalDataTypeParser,
    ): List<DataModelImportCandidateType> =
        candidates
            .mapNotNull { type -> matchType(type.physical, type.parameterNames, physicalType, parser)?.let { type to it } }
            .sortedWith(compareBy({ (_, values) -> values.size }, { (type, _) -> type.name.uppercase() }))
            .map { (type, _) -> type }

    private fun matchType(
        template: String?,
        parameterNames: List<String>,
        physicalType: String,
        parser: PhysicalDataTypeParser,
    ): Map<String, String>? =
        template?.let { parser.match(it, parameterNames, physicalType) }

    private fun deriveFamily(physicalType: String, parser: PhysicalDataTypeParser): PhysicalDataTypeTemplate? =
        parser.deriveTemplate(physicalType)?.takeIf { it.template.length <= MAX_IMPORTED_PHYSICAL_TYPE_LENGTH }

    private fun PhysicalDataTypeTemplate.defaultTypeName(): String =
        template.replace("$", "")

    private fun String?.normalizedTypeName(): String? =
        this?.trim()?.takeIf { it.isNotEmpty() }

    private companion object {
        private const val ORACLE_DB_SYSTEM = "oracle"
    }
}
