import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, Subject, tap } from 'rxjs';
import { DataModelStore } from '../data-model.store';
import { DataModelerDiagramMapper } from './data-modeler-diagram.mapper';
import { DataModelNodeFieldResolver } from '../services/data-model-node-field.resolver';
import { DataModelerState } from './data-modeler.state';
import { SchemaDiagramPatch } from '../../diagrams/schema/model/schema-diagram-patches.model';
import { SchemaDiagramNode } from '../../diagrams/schema/model/schema-diagram-node.model';
import { SchemaDiagramEdge } from '../../diagrams/schema/model/schema-diagram-edge.model';
import { SchemaDiagramPositionSnapshot } from '../../diagrams/schema/model/schema-diagram-position-snapshot.model';
import { DataModelDetails, DataModelModification } from '../models/data-model.model';
import { DataModelNode } from '../models/data-model-node.model';
import { DataModelDiagram } from '../models/data-model-diagram.model';
import { DataModelEdge } from '../models/data-model-edge.model';

@Injectable()
export class DataModelerDiagramState {
  private store = inject(DataModelStore);
  private mapper = inject(DataModelerDiagramMapper);
  private fieldResolver = inject(DataModelNodeFieldResolver);
  private modelerState = inject(DataModelerState);

  private _patches$ = new Subject<SchemaDiagramPatch>();
  private _hasUnsavedPositions = signal<boolean>(false);
  private _activeDiagram = signal<DataModelDiagram | null>(null);

  patches$ = this._patches$.asObservable();
  hasUnsavedPositions = this._hasUnsavedPositions.asReadonly();
  activeDiagram = this._activeDiagram.asReadonly();
  diagramName = computed(() => this._activeDiagram()?.name ?? '');

  private visibleNodeIds = new Set<number>();
  private visibleEdgeIds = new Set<number>();

  initDiagram(diagram: DataModelDiagram): void {
    const model = this.store.model();
    this._activeDiagram.set(diagram);

    if (!model) {
      throw new Error('Cannot initialize modeler without active model and diagram');
    }

    this._patches$.next({ type: 'diagram:clear' });
    this.clearUnsavedPositions();
    this.visibleNodeIds.clear();
    this.visibleEdgeIds.clear();

    const includedNodeIds = new Set((diagram.nodes ?? []).map(e => e.nodeId));
    const nodesToRender = model.nodes.filter(n => includedNodeIds.has(n.nodeId as number));

    for (const node of nodesToRender) {
      const position = this.nodePosition(node.nodeId as number, diagram);
      this._patches$.next({ type: 'node:add', node: this.resolveAndMapNode(node), position });
      this.visibleNodeIds.add(node.nodeId as number);
    }

    for (const edge of model.edges) {
      if (!this.visibleNodeIds.has(edge.fromNodeId) || !this.visibleNodeIds.has(edge.toNodeId)) {
        continue;
      }

      const position = this.edgePosition(edge.edgeId as number, diagram);
      this._patches$.next({ type: 'edge:add', edge: this.mapEdge(edge), position });
      this.visibleEdgeIds.add(edge.edgeId as number);
    }
  }

  applyModification(modification: DataModelModification): void {
    let diagramStructureChanged = false;
    const patchedNodeIds = new Set<number>();

    for (const edgeId of modification.deletedEdgeIds) {
      if (!this.visibleEdgeIds.has(edgeId)) {
        continue;
      }

      this.visibleEdgeIds.delete(edgeId);
      this._patches$.next({ type: 'edge:remove', edgeId });
      diagramStructureChanged = true;
    }

    for (const nodeId of modification.deletedNodeIds) {
      if (!this.visibleNodeIds.has(nodeId)) {
        continue;
      }

      this.visibleNodeIds.delete(nodeId);
      this._patches$.next({ type: 'node:remove', nodeId });
      diagramStructureChanged = true;
    }

    for (const node of modification.updatedNodes) {
      const { nodeId } = node;
      if (nodeId === null || !this.visibleNodeIds.has(nodeId) || patchedNodeIds.has(nodeId)) {
        continue;
      }

      patchedNodeIds.add(nodeId);
      this._patches$.next({ type: 'node:update', node: this.resolveAndMapNode(node) });
      diagramStructureChanged = true;
    }

    for (const edge of modification.updatedEdges) {
      if (!edge.edgeId) {
        continue;
      }

      if (this.visibleEdgeIds.has(edge.edgeId)) {
        this._patches$.next({ type: 'edge:update', edge: this.mapEdge(edge) });
      } else if (this.visibleNodeIds.has(edge.fromNodeId) && this.visibleNodeIds.has(edge.toNodeId)) {
        this.visibleEdgeIds.add(edge.edgeId);
        this._patches$.next({ type: 'edge:add', edge: this.mapEdge(edge) });
        diagramStructureChanged = true;
      }
    }

    for (const nodeId of modification.visuallyStaleNodeIds) {
      if (!this.visibleNodeIds.has(nodeId) || patchedNodeIds.has(nodeId)) {
        continue;
      }

      const node = this.store.nodes().find(n => n.nodeId === nodeId);
      if (node) {
        patchedNodeIds.add(nodeId);
        this._patches$.next({ type: 'node:update', node: this.resolveAndMapNode(node) });
      }
    }

    if (diagramStructureChanged) {
      this.markPositionsUnsaved();
    }
  }

  addNodeToDiagram(node: DataModelNode): void {
    const nodeId = node.nodeId as number;
    this.visibleNodeIds.add(nodeId);
    this._patches$.next({ type: 'node:add', node: this.resolveAndMapNode(node) });
    this.emitNewlyVisibleEdges(nodeId);
    this.markPositionsUnsaved();
  }

  getAvailableNodes(): DataModelNode[] {
    const model = this.store.model() as DataModelDetails;
    return model.nodes.filter(n => n.nodeId !== null && !this.visibleNodeIds.has(n.nodeId));
  }

  savePositions(snapshot: SchemaDiagramPositionSnapshot): Observable<unknown> {
    const diagram = this.activeDiagram() as DataModelDiagram;

    const updatedDiagram: DataModelDiagram = {
      ...diagram,
      nodes: Object.entries(snapshot.nodes).map(([id, pos]) => ({
        nodeId: Number(id),
        x: pos.x,
        y: pos.y,
        width: pos.width,
        height: pos.height,
      })),
      edges: Object.entries(snapshot.edges).map(([id, pos]) => ({
        edgeId: Number(id),
        points: pos.points,
      })),
    };

    return this.modelerState.withLoading(
      this.store.updateDiagram(updatedDiagram).pipe(
        tap(updated => {
          this._activeDiagram.set(updated);
          this.clearUnsavedPositions();
        }),
      ),
    );
  }

  updateDiagramName(name: string): Observable<unknown> {
    const diagram = this.activeDiagram() as DataModelDiagram;

    return this.modelerState.withLoading(
      this.store.updateDiagram({ ...diagram, name }).pipe(
        tap(updated => this._activeDiagram.set(updated)),
      ),
    );
  }

  deleteDiagram(): Observable<boolean> {
    const diagram = this.activeDiagram() as DataModelDiagram;

    return this.modelerState.withLoading(
      this.store.deleteDiagram(diagram.id as number).pipe(
        tap(() => this._activeDiagram.set(null)),
      ),
    );
  }

  removeNodeFromDiagram(nodeId: number): void {
    const model = this.store.model() as DataModelDetails;

    for (const edge of model.edges) {
      const edgeId = edge.edgeId as number;

      if ((edge.fromNodeId === nodeId || edge.toNodeId === nodeId) && this.visibleEdgeIds.has(edgeId)) {
        this.visibleEdgeIds.delete(edgeId);
        this._patches$.next({ type: 'edge:remove', edgeId });
      }
    }

    this.visibleNodeIds.delete(nodeId);
    this._patches$.next({ type: 'node:remove', nodeId });
    this.markPositionsUnsaved();
  }

  isEdgeVisible(edgeId: number): boolean {
    return this.visibleEdgeIds.has(edgeId);
  }

  focusEdge(edgeId: number): void {
    this._patches$.next({ type: 'edge:focus', edgeId });
  }

  focusNode(nodeId: number): void {
    this._patches$.next({ type: 'node:focus', nodeId });
  }

  markPositionsUnsaved(): void {
    this._hasUnsavedPositions.set(true);
  }

  clearUnsavedPositions(): void {
    this._hasUnsavedPositions.set(false);
  }

  private resolveAndMapNode(node: DataModelNode): SchemaDiagramNode {
    const fields = this.fieldResolver.resolveFields(node).map(row => row.field);
    return this.mapper.nodeToDiagramNode({ ...node, fields }, this.store.dataTypes(), this.store.edges());
  }

  private mapEdge(edge: DataModelEdge): SchemaDiagramEdge {
    const target = this.store.nodes().find(node => node.nodeId === edge.toNodeId);
    return this.mapper.edgeToDiagramEdge(edge, target?.unifiedFields);
  }

  private emitNewlyVisibleEdges(newNodeId: number): void {
    const model = this.store.model() as DataModelDetails;

    for (const edge of model.edges) {
      if (this.visibleEdgeIds.has(edge.edgeId as number)) {
        continue;
      }

      const connectsNew = edge.fromNodeId === newNodeId || edge.toNodeId === newNodeId;
      const bothVisible = this.visibleNodeIds.has(edge.fromNodeId) && this.visibleNodeIds.has(edge.toNodeId);

      if (connectsNew && bothVisible) {
        this.visibleEdgeIds.add(edge.edgeId as number);
        this._patches$.next({ type: 'edge:add', edge: this.mapEdge(edge) });
      }
    }
  }

  private nodePosition(nodeId: number, diagram: DataModelDiagram) {
    const pos = (diagram.nodes ?? []).find(n => n.nodeId === nodeId);
    return pos ? { x: pos.x, y: pos.y, width: pos.width, height: pos.height } : undefined;
  }

  private edgePosition(edgeId: number, diagram: DataModelDiagram) {
    const pos = (diagram.edges ?? []).find(e => e.edgeId === edgeId);
    return pos ? { points: [...pos.points] } : undefined;
  }
}
