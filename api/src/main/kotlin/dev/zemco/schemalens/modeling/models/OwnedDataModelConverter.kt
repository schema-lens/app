package dev.zemco.schemalens.modeling.models

import dev.zemco.schemalens.ResourceNotFoundException
import dev.zemco.schemalens.auth.UserService
import org.springframework.core.convert.converter.Converter
import org.springframework.stereotype.Component

@Component
class OwnedDataModelConverter(
    private val dataModelService: DataModelService,
    private val userService: UserService,
) : Converter<String, OwnedDataModel> {

    override fun convert(rawModelId: String): OwnedDataModel {
        val modelId = rawModelId.toLongOrNull()
            ?: throw IllegalArgumentException("Data model ID must be a valid number!")

        if (!dataModelService.isModelOwnedBy(modelId, userService.getCurrentUser().id!!)) {
            throw ResourceNotFoundException.withId("Data model", modelId)
        }

        return OwnedDataModel(modelId)
    }
}
