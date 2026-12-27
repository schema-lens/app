import { computed, inject, Injectable } from '@angular/core';
import { DataModelStore } from '../data-model.store';
import { DataModelEdge } from '../models/data-model-edge.model';
import { DataModelNode, DataModelUnifiedField, DataModelUnifiedFieldInput } from '../models/data-model-node.model';
import { DirectResolvedField, EdgeResolvedField, ResolvedField, UnifiedResolvedField } from '../models/resolved-field.model';

@Injectable({ providedIn: 'root' })
export class DataModelNodeFieldResolver {
  private readonly store = inject(DataModelStore);

  private readonly sourceFieldsById = computed(() => {
    const fields = this.store.nodes().flatMap(node => node.fields);
    return new Map(fields.map(field => [field.fieldId, field]));
  });

  resolveFields(node: DataModelNode, edges: DataModelEdge[] = this.store.edges()): ResolvedField[] {
    const directFields = node.fields.map<DirectResolvedField>(field => ({ source: 'direct', field }));
    const edgeFields = this.resolveEdgeFields(node.nodeId, edges);
    const unifiedFields = this.resolveUnifiedFields(node.unifiedFields, edgeFields);

    const groupedMembers = new Set(unifiedFields.flatMap(row => row.members));
    const standaloneEdgeFields = edgeFields.filter(row => !groupedMembers.has(row));

    return [...directFields, ...standaloneEdgeFields, ...unifiedFields].sort(this.compareFields);
  }

  private resolveEdgeFields(nodeId: number | null, edges: DataModelEdge[]): EdgeResolvedField[] {
    const sourceFieldsById = this.sourceFieldsById();
    const rows: EdgeResolvedField[] = [];

    for (const edge of edges) {
      if (edge.toNodeId !== nodeId) {
        continue;
      }

      for (const field of edge.fields) {
        const source = sourceFieldsById.get(field.sourceNodeFieldId);
        if (!source) {
          continue;
        }

        rows.push({
          source: 'edge',
          edge,
          field: { ...source, ...field, isPrimaryKey: edge.isIdentifying, isNullable: !edge.isMandatory, checkName: null },
        });
      }
    }

    return rows;
  }

  private resolveUnifiedFields(fields: DataModelUnifiedField[], edgeFields: EdgeResolvedField[]): UnifiedResolvedField[] {
    const edgeFieldsById = new Map(edgeFields.map(row => [row.field.fieldId, row]));

    return fields.flatMap<UnifiedResolvedField>(field => {
      const members = field.memberFieldIds
        .map(id => edgeFieldsById.get(id))
        .filter(member => member !== undefined)
        .sort(this.compareFields);

      return members.length ? [this.resolveUnifiedField(field, members)] : [];
    });
  }

  resolveUnifiedField(
    { fieldId, name, position, sourceNodeFieldId }: Omit<DataModelUnifiedFieldInput, 'memberFieldIds'>,
    members: EdgeResolvedField[],
  ): UnifiedResolvedField {
    const { typeId, typeParameters } = members[0].field;
    return {
      source: 'unified',
      members,
      field: {
        fieldId,
        name,
        position,
        sourceNodeFieldId,
        typeId,
        typeParameters,
        isPrimaryKey: members.some(member => member.field.isPrimaryKey),
        isNullable: members.every(member => member.field.isNullable),
        comment: null,
        checkName: null,
      },
    };
  }

  private compareFields(a: ResolvedField, b: ResolvedField): number {
    if (a.field.position !== b.field.position) {
      return a.field.position - b.field.position;
    }

    const aIsEdge = a.source === 'edge';
    const bIsEdge = b.source === 'edge';
    if (aIsEdge !== bIsEdge) {
      return aIsEdge ? 1 : -1;
    }

    return (a.field.fieldId ?? 0) - (b.field.fieldId ?? 0);
  }
}
