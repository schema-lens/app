import { inject, Injectable } from '@angular/core';
import { DataModelStore } from '../data-model.store';
import { DataModelConstraint, DataModelImplicitConstraintNames } from '../models/data-model-constraint.model';
import { DataModelEdge } from '../models/data-model-edge.model';
import { DataModelNode } from '../models/data-model-node.model';
import { inheritedMembers, ResolvedField } from '../models/resolved-field.model';
import { DataModelNodeFieldResolver } from './data-model-node-field.resolver';

@Injectable({ providedIn: 'root' })
export class DataModelNodeConstraintResolver {
  private store = inject(DataModelStore);
  private fieldResolver = inject(DataModelNodeFieldResolver);

  resolveImplicitConstraintNames({ nodeId, primaryKeyName }: DataModelNode): DataModelImplicitConstraintNames {
    const edgeConstraintNames = this.store.edges()
      .filter(edge => edge.toNodeId === nodeId)
      .map(({ edgeId, foreignKeyName, uniqueName }) => ({ edgeId, foreignKeyName, uniqueName }));

    return { primaryKeyName, edgeConstraintNames };
  }

  resolveImplicitConstraints(
    node: DataModelNode,
    edges: DataModelEdge[],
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
        generatedName: this.generateName(patterns.primaryKey, name),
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
        generatedName: this.generateName(patterns.foreignKey, name, referencedName),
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
          generatedName: this.generateName(patterns.unique, name, referencedName),
          fieldNames,
        });
      }
    }

    return constraints;
  }

  private belongsToEdge(row: ResolvedField, edgeId: number): boolean {
    return row.source !== 'direct' && inheritedMembers(row).some(member => member.edge.edgeId === edgeId);
  }

  private generateName(pattern: string, table: string, referencedTable = ''): string {
    return pattern.replace(/{(referenced_)?table}/g, (_, referenced) => referenced ? referencedTable : table);
  }
}
