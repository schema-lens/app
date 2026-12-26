export type DataModelConstraintType = 'PRIMARY_KEY' | 'FOREIGN_KEY' | 'UNIQUE' | 'CHECK';

export interface DataModelConstraint {
  constraintId: number | null;
  name: string;
  type: DataModelConstraintType;
  fieldNames: string[];
}
