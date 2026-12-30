package dev.zemco.schemalens.modeling.imports

class DataModelImportTypeDecisionMissingException(physicalType: String) :
    RuntimeException("No data type decision was given for physical data type '$physicalType'.")

class DataModelImportTypeDecisionInvalidException(physicalType: String, reason: String) :
    RuntimeException("Data type decision for physical data type '$physicalType' is invalid: $reason")
