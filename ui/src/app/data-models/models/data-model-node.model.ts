import { DataModelEdgeConstraintNames } from './data-model-constraint.model';

export interface DataModelNodeSummary {
  nodeId: number | null;
  name: string;
}

export interface DataModelNode extends DataModelNodeSummary {
  comment: string | null;
  primaryKeyName: string | null;
  fields: DataModelField[];
  unifiedFields: DataModelUnifiedField[];
}

export interface DataModelField {
  fieldId: number | null;
  name: string;
  typeId: number;
  isPrimaryKey: boolean;
  isNullable: boolean;
  position: number;
  typeParameters: DataModelFieldDataTypeParameter[];
  comment: string | null;
  checkName: string | null;
}

export interface DataModelFieldDataTypeParameter {
  name: string;
  value: string | null;
}

export interface DataModelUnifiedFieldInput {
  fieldId: number | null;
  sourceNodeFieldId: number;
  name: string;
  position: number;
  memberFieldIds: number[];
}

export interface DataModelUnifiedField extends DataModelUnifiedFieldInput {
  fieldId: number;
}

export interface DataModelNodeDefinitionUpdate extends DataModelNodeSummary {
  comment: string | null;
  primaryKeyName: string | null;
  fields: DataModelField[];
  edgeFields?: DataModelEdgeFieldEdit[];
  unifiedFields?: DataModelUnifiedFieldInput[];
  edgeConstraintNames?: DataModelEdgeConstraintNames[];
}

export interface DataModelEdgeFieldEdit {
  fieldId: number;
  name: string;
  position: number;
}
