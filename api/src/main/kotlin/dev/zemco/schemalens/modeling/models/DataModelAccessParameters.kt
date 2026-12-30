package dev.zemco.schemalens.modeling.models

import dev.zemco.schemalens.ResourceNotFoundException
import dev.zemco.schemalens.auth.ResourceAccessDeniedException
import dev.zemco.schemalens.auth.UserService
import org.springframework.core.convert.converter.Converter
import org.springframework.stereotype.Component

/** Model that the current user can at least view. */
data class AccessibleDataModel(val id: Long, val role: DataModelRole)

/** Model that the current user is allowed to edit. The edit lock is checked separately, see [DataModelLoader]. */
data class EditableDataModel(val id: Long)

/** Model that belongs to the current user. */
data class OwnedDataModel(val id: Long)

@Component
class DataModelAccessResolver(
    private val dataModelService: DataModelService,
    private val userService: UserService,
) {
    fun resolve(rawModelId: String, isAllowed: (DataModelRole) -> Boolean = { true }): AccessibleDataModel {
        val modelId = rawModelId.toLongOrNull()
            ?: throw IllegalArgumentException("Data model ID must be a valid number!")
        val role = dataModelService.getRole(modelId, userService.getCurrentUser().id!!)
            ?: throw ResourceNotFoundException.withId("Data model", modelId)

        if (!isAllowed(role)) {
            throw ResourceAccessDeniedException()
        }

        return AccessibleDataModel(modelId, role)
    }
}

@Component
class AccessibleDataModelConverter(
    private val resolver: DataModelAccessResolver,
) : Converter<String, AccessibleDataModel> {
    override fun convert(rawModelId: String): AccessibleDataModel = resolver.resolve(rawModelId)
}

@Component
class EditableDataModelConverter(
    private val resolver: DataModelAccessResolver,
) : Converter<String, EditableDataModel> {
    override fun convert(rawModelId: String): EditableDataModel =
        EditableDataModel(resolver.resolve(rawModelId) { it.canEdit }.id)
}

@Component
class OwnedDataModelConverter(
    private val resolver: DataModelAccessResolver,
) : Converter<String, OwnedDataModel> {
    override fun convert(rawModelId: String): OwnedDataModel =
        OwnedDataModel(resolver.resolve(rawModelId) { it == DataModelRole.OWNER }.id)
}
