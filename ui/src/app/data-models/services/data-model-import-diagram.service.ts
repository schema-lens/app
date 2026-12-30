import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { DataModelStore } from '../data-model.store';
import { DataModelerDiagramMapper } from '../modeler/data-modeler-diagram.mapper';
import { DataModelDataTypeResolver } from './data-model-data-type.resolver';
import { DataModelNodeFieldResolver } from './data-model-node-field.resolver';
import { DiagramLayoutService } from '../../diagrams/diagram-layout.service';
import { SchemaDiagramNodeComponent } from '../../diagrams/schema/node/schema-diagram-node.component';
import { DataModelDiagram, DataModelDiagramNodePosition } from '../models/data-model-diagram.model';

@Injectable()
export class DataModelImportDiagramService {
  private store = inject(DataModelStore);
  private mapper = inject(DataModelerDiagramMapper);
  private fieldResolver = inject(DataModelNodeFieldResolver);
  private typeResolver = inject(DataModelDataTypeResolver);
  private layoutService = inject(DiagramLayoutService);

  createDiagram(name: string, nodeIds: number[]): Observable<DataModelDiagram> {
    const includedNodeIds = new Set(nodeIds);
    const nodes = this.store.nodes().filter(node => includedNodeIds.has(node.nodeId as number));
    const edges = this.store.edges().filter(edge => includedNodeIds.has(edge.fromNodeId) && includedNodeIds.has(edge.toNodeId));

    const sizedNodes = nodes.map(node => {
      const fields = this.fieldResolver.resolveFields(node).map(row => row.field);
      const diagramNode = this.mapper.nodeToDiagramNode({ ...node, fields }, this.store.dataTypes(), edges);

      const physicalFields = diagramNode.fields.map((field, index) => ({
        ...field,
        type: this.typeResolver.resolveFromContext(
          fields[index].typeId,
          this.store.dataTypes(),
          'oracle',
          fields[index].typeParameters,
        ),
      }));

      return {
        id: String(node.nodeId),
        ...SchemaDiagramNodeComponent.estimateDimensions({ ...diagramNode, fields: physicalFields }),
      };
    });

    const layout = this.layoutService.layoutDigraph(
      sizedNodes,
      edges.map(edge => ({ id: String(edge.edgeId), fromId: String(edge.fromNodeId), toId: String(edge.toNodeId) })),
    );

    const nodePositions = sizedNodes.map<DataModelDiagramNodePosition>(({ id, width, height }) => ({
      nodeId: Number(id),
      x: layout.nodes[id].x,
      y: layout.nodes[id].y,
      width,
      height,
    }));

    return this.store.createDiagram({ id: null, name, type: 'oracle', nodes: nodePositions, edges: [] });
  }
}
