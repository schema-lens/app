import { DataModelEdge } from './data-model-edge.model';

interface BaseDataModelConstraint {
  constraintId: number | null; // null for implicit constraints
  customName: string | null;
  generatedName: string | null;
  fieldNames: string[];
}

export interface DataModelPrimaryKeyConstraint extends BaseDataModelConstraint {
  type: 'PRIMARY_KEY';
}

export interface DataModelForeignKeyConstraint extends BaseDataModelConstraint {
  type: 'FOREIGN_KEY';
  edgeId: number;
}

export interface DataModelUniqueConstraint extends BaseDataModelConstraint {
  type: 'UNIQUE';
  edgeId: number | null;
}

export interface DataModelCheckConstraint extends BaseDataModelConstraint {
  type: 'CHECK';
  expression: string;
}

export type DataModelConstraint =
  | DataModelPrimaryKeyConstraint
  | DataModelForeignKeyConstraint
  | DataModelUniqueConstraint
  | DataModelCheckConstraint;

export type DataModelConstraintType = DataModelConstraint['type'];

export function constraintName({ customName, generatedName }: DataModelConstraint): string | null {
  return customName ?? generatedName;
}

export function otherConstraintNames(constraints: DataModelConstraint[], exclude?: DataModelConstraint): string[] {
  return constraints
    .filter(row => row !== exclude)
    .map(constraintName)
    .filter(name => name !== null);
}

export type DataModelEdgeConstraintNames = Pick<DataModelEdge, 'edgeId' | 'foreignKeyName' | 'uniqueName'>;

export interface DataModelImplicitConstraintNames {
  primaryKeyName: string | null;
  edgeConstraintNames: DataModelEdgeConstraintNames[];
}
