export type DataModelImportTypeAction = 'EXISTING' | 'CREATE_EXACT' | 'CREATE_PARAMETERIZED';

export type DataModelImportWarningCode =
  | 'NAME_SHORTENED'
  | 'RELATIONSHIP_OUTSIDE_SELECTION'
  | 'RELATIONSHIP_NOT_PRIMARY_KEY'
  | 'RELATIONSHIP_PARTIAL_PRIMARY_KEY'
  | 'RELATIONSHIP_IDENTIFYING_CYCLE'
  | 'RELATIONSHIP_OVERLAPPING_COLUMNS'
  | 'RELATIONSHIP_SELF_MANDATORY'
  | 'COLUMN_NULLABILITY_CHANGED'
  | 'COLUMN_TYPE_CHANGED'
  | 'TYPE_PHYSICAL_CHANGED';

export interface DataModelImportTablesInput {
  tableNames: string[];
}

export interface DataModelImportInput {
  name: string;
  tableNames: string[];
  typeDecisions: DataModelImportTypeDecision[];
}

export interface DataModelImportTypeDecision {
  physicalType: string;
  action: DataModelImportTypeAction;
  typeId: number | null;
  newTypeName: string | null;
}

export interface DataModelImportTypeDecisionDraft extends Omit<DataModelImportTypeDecision, 'action'> {
  action: DataModelImportTypeAction | null;
}

export interface DataModelImportPreview {
  tables: DataModelImportTable[];
  physicalTypes: DataModelImportPhysicalType[];
  dataTypes: DataModelImportDataType[];
  warnings: DataModelImportWarning[];
}

export interface DataModelImportDataType {
  typeId: number;
  name: string;
  physicalType: string | null;
}

export interface DataModelImportTable {
  tableName: string;
}

export interface DataModelImportPhysicalType {
  physicalType: string;
  columnCount: number;
  exactAvailable: boolean;
  familyTemplate: string | null;
  matchingTypeIds: number[];
}

export interface DataModelImportWarning {
  code: DataModelImportWarningCode;
  tableName: string | null;
  subject: string | null;
  detail: string | null;
}

export interface DataModelImportResult {
  modelId: number;
  createdNodeIds: number[];
}
