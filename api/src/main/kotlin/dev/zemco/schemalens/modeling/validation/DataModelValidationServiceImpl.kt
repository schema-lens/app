package dev.zemco.schemalens.modeling.validation

import dev.zemco.schemalens.modeling.models.DataModelContext
import org.springframework.stereotype.Service

@Service
class DataModelValidationServiceImpl(
    private val rules: List<DataModelValidationRule>,
) : DataModelValidationService {

    override fun getSupportedRuleIds(context: DataModelContext): Set<String> =
        rules.filter { it.supports(context) }.map { it.id }.toSet()

    override fun validate(
        target: DataModelValidationTarget,
        options: DataModelValidationOptions,
    ): DataModelValidationResult =
        DataModelValidationResult(
            issues = rules
                .filter { it.supports(target.context) }
                .filter { it.id in options.enabledRuleIds }
                .flatMap { it.validate(target) },
        )
}
