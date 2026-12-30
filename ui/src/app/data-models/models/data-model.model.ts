import { DataModelNode } from './data-model-node.model';
import { DataModelEdge } from './data-model-edge.model';
import { DataModelDiagram } from './data-model-diagram.model';
import { DataModelDataType } from './data-model-data-type.model';
import { DataModelRole } from '../edit-session/data-model-edit-session.model';

export interface DataModel {
  id: number | null;
  name: string;
  enabledContexts: DataModelEnabledContexts;
  owner: string;
  project: DataModelProject | null;
  role: DataModelRole;
}

export type DataModelProperties = Pick<DataModel, 'id' | 'name' | 'enabledContexts'> & { projectId: string | null };

/** Collaborators of the project have access to the data model. */
export interface DataModelProject {
  id: string;
  name: string;
}

export interface DataModelEnabledContexts {
  oracleEnabled: boolean;
}

export interface DataModelDetails {
  enabledContexts: DataModelEnabledContexts;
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
