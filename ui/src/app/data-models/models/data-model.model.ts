import { DataModelNode } from './data-model-node.model';
import { DataModelEdge } from './data-model-edge.model';
import { DataModelDiagram } from './data-model-diagram.model';
import { DataModelDataType } from './data-model-data-type.model';
import { DataModelConstraintNamePatterns } from './data-model-constraint-name-patterns.model';

export interface DataModel {
  id: number;
  name: string;
  enabledContexts: DataModelEnabledContexts;
  constraintNamePatterns: DataModelConstraintNamePatterns;
}

export interface DataModelInput {
  name: string;
  enabledContexts: DataModelEnabledContexts;
  constraintNamePatterns?: DataModelConstraintNamePatterns;
}

export interface DataModelEnabledContexts {
  oracleEnabled: boolean;
}

export interface DataModelDetails {
  enabledContexts: DataModelEnabledContexts;
  constraintNamePatterns: DataModelConstraintNamePatterns;
  dataTypes: DataModelDataType[];
  nodes: DataModelNode[];
  edges: DataModelEdge[];
  diagrams: DataModelDiagram[];
}

export interface DataModelModification {
  updatedNodes: DataModelNode[];
  updatedEdges: DataModelEdge[];
  deletedNodeIds: number[];
  deletedEdgeIds: number[];
  visuallyStaleNodeIds: number[];
}
