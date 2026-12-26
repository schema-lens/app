import { DataModelNodeSummary } from './data-model-node.model';
import { TranslationParams } from '../../core/translate/translate.types';

export interface DataModelEdge {
  edgeId: number | null;
  modelId: number;
  fromNodeId: number;
  toNodeId: number;
  type: DataModelEdgeType;
  isMandatory: boolean;
  isIdentifying: boolean;
  comment: string | null;
  foreignKeyName: string | null;
  uniqueName: string | null;
  fields: DataModelEdgeField[];
}

export type DataModelEdgeType = '1:1' | '1:N';

export interface DataModelEdgeField {
  fieldId: number;
  sourceNodeFieldId: number;
  parentFieldId: number;
  name: string;
  position: number;
}

export function dataModelEdgeTitleParams(edge: DataModelEdge, nodes: DataModelNodeSummary[]): TranslationParams {
  const nodeName = (nodeId: number) => nodes.find(node => node.nodeId === nodeId)?.name;
  return { from: nodeName(edge.fromNodeId), to: nodeName(edge.toNodeId) };
}
