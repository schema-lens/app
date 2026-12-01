import { DataModelEdge, DataModelEdgeField } from './data-model-edge.model';
import { DataModelField, DataModelUnifiedFieldInput } from './data-model-node.model';

export interface DirectResolvedField {
  source: 'direct';
  field: DataModelField;
}

export interface EdgeResolvedField {
  source: 'edge';
  field: DataModelField & DataModelEdgeField;
  edge: DataModelEdge;
}

export interface UnifiedResolvedField {
  source: 'unified';
  field: DataModelField & Omit<DataModelUnifiedFieldInput, 'memberFieldIds'>;
  members: EdgeResolvedField[];
}

export type InheritedResolvedField = EdgeResolvedField | UnifiedResolvedField;

export type ResolvedField = DirectResolvedField | InheritedResolvedField;

export function inheritedMembers(row: InheritedResolvedField): EdgeResolvedField[] {
  return row.source === 'unified' ? row.members : [row];
}
