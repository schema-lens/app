package dev.zemco.schemalens.modeling.types

import dev.zemco.schemalens.modeling.models.DataModel
import jakarta.persistence.EntityManager
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class DataModelDataTypeParameterServiceImpl(
    private val entityManager: EntityManager,
) : DataModelDataTypeParameterService {

    @Transactional
    override fun syncParameters(dataType: DataModelDataType, parameters: List<DataModelDataTypeParameterDto>) {
        val typeId = dataType.id ?: return
        val parameterNames = normalizeParameterNames(parameters)
        val existingByName = dataType.parameters.associateBy { it.id.name.uppercase() }
        val requestedKeys = parameterNames.map { it.uppercase() }.toSet()

        val removedParameters = dataType.parameters.filter { it.id.name.uppercase() !in requestedKeys }

        removeFieldValues(typeId, removedParameters.map { it.id.name }.toSet(), dataType.model)
        dataType.parameters.removeAll(removedParameters.toSet())

        val retainedKeys = dataType.parameters.map { it.id.name.uppercase() }.toSet()
        val newParameters = parameterNames
            .filter { it.uppercase() !in retainedKeys }
            .map { parameterName ->
                existingByName[parameterName.uppercase()]
                    ?: DataModelDataTypeParameter(
                        id = DataModelDataTypeParameter.Id(
                            typeId = typeId,
                            name = parameterName,
                        ),
                        dataType = dataType,
                    )
            }

        dataType.parameters.addAll(newParameters)
    }

    private fun removeFieldValues(typeId: Long, parameterNames: Set<String>, model: DataModel) {
        if (parameterNames.isEmpty()) {
            return
        }

        model.nodes.asSequence().flatMap { it.nodeFields }.forEach { field ->
            val removedValues = field.typeParameters.filter { it.id.typeId == typeId && it.id.name in parameterNames }

            field.typeParameters.removeAll(removedValues.toSet())
            removedValues.forEach(entityManager::remove)
        }
    }

    private fun normalizeParameterNames(parameters: List<DataModelDataTypeParameterDto>): List<String> {
        val normalizedNames = mutableSetOf<String>()

        return parameters.map { parameter ->
            val normalizedName = parameter.name.trim()
            val normalizedKey = normalizedName.uppercase()

            if (!normalizedNames.add(normalizedKey)) {
                throw DataTypeParameterExistsException(normalizedName)
            }

            normalizedName
        }
    }
}
