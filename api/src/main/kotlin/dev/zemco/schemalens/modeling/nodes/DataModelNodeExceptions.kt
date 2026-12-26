package dev.zemco.schemalens.modeling.nodes

class NodeExistsException(name: String) :
    RuntimeException("Node with name '$name' already exists!")

class DataModelNodeEdgeConstraintNamesInvalidException(nodeId: Long) :
    RuntimeException("Constraint names for node '$nodeId' must use unique identifiers of the edges leading to this node.")
