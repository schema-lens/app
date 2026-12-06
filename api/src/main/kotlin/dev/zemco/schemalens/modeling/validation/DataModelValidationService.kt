package dev.zemco.schemalens.modeling.validation

import dev.zemco.schemalens.modeling.models.DataModelContext

interface DataModelValidationService {
    fun getSupportedRuleIds(context: DataModelContext): Set<String>
    fun validate(target: DataModelValidationTarget, options: DataModelValidationOptions): DataModelValidationResult
}
