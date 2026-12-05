package dev.zemco.schemalens.modeling.edges

class DataModelEdgeIdentifyingCycleException :
    RuntimeException("Edge would introduce a cycle in identifying relationships.")

class DataModelEdgeMandatorySelfRelationshipException :
    RuntimeException("A relationship to the same node cannot be mandatory.")
