import { inject, Injectable } from '@angular/core';
import { DataModelingDbSystem } from '../data-model-context.state';
import { DataModelStore } from '../data-model.store';
import { DataModelCheckConstraint, DataModelConstraint, DataModelImplicitConstraintNames } from '../models/data-model-constraint.model';
import { DataModelEdge } from '../models/data-model-edge.model';
import { DataModelNode } from '../models/data-model-node.model';
import { inheritedMembers, ResolvedField } from '../models/resolved-field.model';
import { DataModelDataTypeResolver } from './data-model-data-type.resolver';
import { DataModelNodeFieldResolver } from './data-model-node-field.resolver';

@Injectable({ providedIn: 'root' })
export class DataModelNodeConstraintResolver {
  private store = inject(DataModelStore);
  private fieldResolver = inject(DataModelNodeFieldResolver);
  private typeResolver = inject(DataModelDataTypeResolver);

  resolveImplicitConstraintNames({ nodeId, primaryKeyName }: DataModelNode): DataModelImplicitConstraintNames {
    const edgeConstraintNames = this.store.edges()
      .filter(edge => edge.toNodeId === nodeId)
      .map(({ edgeId, foreignKeyName, uniqueName }) => ({ edgeId, foreignKeyName, uniqueName }));

    return { primaryKeyName, edgeConstraintNames };
  }

  resolveImplicitConstraints(
    node: DataModelNode,
    edges: DataModelEdge[],
    dbSystem: DataModelingDbSystem | null,
    fields: ResolvedField[] = this.fieldResolver.resolveFields(node, edges),
  ): DataModelConstraint[] {
    const patterns = this.store.model()?.constraintNamePatterns;
    if (!patterns) {
      return [];
    }

    const { nodeId, name, primaryKeyName } = node;
    const constraints: DataModelConstraint[] = [];
    const primaryKeyFields = fields.filter(row => row.field.isPrimaryKey);

    if (primaryKeyFields.length) {
      constraints.push({
        type: 'PRIMARY_KEY',
        constraintId: null,
        customName: primaryKeyName,
        generatedName: this.generateName(patterns.primaryKey, { table: name }),
        fieldNames: primaryKeyFields.map(row => row.field.name),
      });
    }

    for (const { edgeId, fromNodeId, toNodeId, type, foreignKeyName, uniqueName } of edges) {
      if (edgeId === null || toNodeId !== nodeId) {
        continue;
      }

      const edgeFields = fields.filter(row => this.belongsToEdge(row, edgeId));
      if (!edgeFields.length) {
        continue;
      }

      const fieldNames = edgeFields.map(row => row.field.name);

      const referencedName = fromNodeId === nodeId
        ? name
        : this.store.nodes().find(node => node.nodeId === fromNodeId)?.name;

      constraints.push({
        type: 'FOREIGN_KEY',
        constraintId: null,
        edgeId,
        customName: foreignKeyName,
        generatedName: this.generateName(patterns.foreignKey, { table: name, referenced_table: referencedName }),
        fieldNames,
      });

      const coveredByPrimaryKey = edgeFields.length === primaryKeyFields.length
        && edgeFields.every(row => row.field.isPrimaryKey);

      if (type === '1:1' && !coveredByPrimaryKey) {
        constraints.push({
          type: 'UNIQUE',
          constraintId: null,
          edgeId,
          customName: uniqueName,
          generatedName: this.generateName(patterns.unique, { table: name, referenced_table: referencedName }),
          fieldNames,
        });
      }
    }

    return dbSystem ? [...constraints, ...this.resolveCheckConstraints(name, fields, dbSystem)] : constraints;
  }

  private resolveCheckConstraints(table: string, fields: ResolvedField[], dbSystem: DataModelingDbSystem): DataModelCheckConstraint[] {
    return fields.flatMap<DataModelCheckConstraint>(row => {
      if (row.source !== 'direct') {
        // values of inherited fields are already checked in the table they come from
        return [];
      }

      const { name, typeId, typeParameters, checkName } = row.field;

      const mapping = this.store.dataTypes()
        .find(type => type.typeId === typeId)?.mappings
        .find(mapping => mapping.dbSystem === dbSystem);

      if (!mapping?.checkConstraint) {
        return [];
      }

      const pattern = mapping.checkConstraintNamePattern;
      return [{
        type: 'CHECK',
        constraintId: null,
        customName: checkName,
        generatedName: pattern && this.generateName(pattern, { table, column: name }),
        fieldNames: [name],
        expression: this.typeResolver.applyParameters(mapping.checkConstraint, typeParameters).replaceAll('{column}', () => name),
      }];
    });
  }

  private belongsToEdge(row: ResolvedField, edgeId: number): boolean {
    return row.source !== 'direct' && inheritedMembers(row).some(member => member.edge.edgeId === edgeId);
  }

  private generateName(pattern: string, values: Record<string, string | undefined>): string {
    return pattern.replace(/{(\w+)}/g, (_, placeholder) => values[placeholder] ?? '');
  }
}
