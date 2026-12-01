import { inject, Injectable } from '@angular/core';
import { DataModelDataType } from '../models/data-model-data-type.model';
import { DataModelEdge } from '../models/data-model-edge.model';
import { DataModelField, DataModelNode, DataModelUnifiedField } from '../models/data-model-node.model';
import { SchemaDiagramNode } from '../../diagrams/schema/model/schema-diagram-node.model';
import { EDGE_TYPE_ONE_TO_MANY, EDGE_TYPE_ONE_TO_ONE, SchemaDiagramEdge } from '../../diagrams/schema/model/schema-diagram-edge.model';
import { SchemaDiagramField } from '../../diagrams/schema/model/schema-diagram-field.model';
import { DataModelDataTypeResolver } from '../services/data-model-data-type.resolver';
import { DataModelContextState } from '../data-model-context.state';

@Injectable()
export class DataModelerDiagramMapper {
  private typeResolver = inject(DataModelDataTypeResolver);
  private contextState = inject(DataModelContextState);

  nodeToDiagramNode(node: DataModelNode, dataTypes: DataModelDataType[], parentEdges: DataModelEdge[] = []): SchemaDiagramNode {
    return {
      id: node.nodeId as number,
      name: node.name,
      fields: node.fields.map(f => this.fieldToDiagramField(f, dataTypes)),
      parentEdges: parentEdges
        .filter(e => e.toNodeId === node.nodeId)
        .map(e => this.edgeToDiagramEdge(e, node.unifiedFields)),
      uniqueFieldGroups: [],
    };
  }

  edgeToDiagramEdge(edge: DataModelEdge, unifiedFields: DataModelUnifiedField[] = []): SchemaDiagramEdge {
    return {
      id: edge.edgeId as number,
      fromNode: edge.fromNodeId,
      toNode: edge.toNodeId,
      type: edge.type === '1:1' ? EDGE_TYPE_ONE_TO_ONE : EDGE_TYPE_ONE_TO_MANY,
      mandatory: edge.isMandatory,
      identifying: edge.isIdentifying,
      references: edge.fields.map(field => ({
        fromFieldName: field.name,
        toFieldName: unifiedFields.find(unified => unified.memberFieldIds.includes(field.fieldId))?.name ?? field.name,
      })),
    };
  }

  private fieldToDiagramField(attr: DataModelField, dataTypes: DataModelDataType[]): SchemaDiagramField {
    return {
      name: attr.name,
      type: this.typeResolver.resolveFromContext(
        attr.typeId,
        dataTypes,
        this.contextState.context(),
        attr.typeParameters,
      ),
      key: attr.isPrimaryKey,
      nullable: attr.isNullable,
    };
  }
}
