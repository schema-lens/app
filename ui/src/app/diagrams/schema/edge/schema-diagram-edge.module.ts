import { ModuleDeclaration } from 'didi';
import { AnchoredConnectionDockingModule } from '../../connection/anchored-connection-docking.module';
import { OrthogonalConnectionHandlesModule } from '../../connection/orthogonal-connection-handles.module';
import { SelfLoopResizeModule } from '../../connection/self-loop-resize.module';
import { SchemaDiagramBendpointMoveFn } from './schema-diagram-bendpoint-move.fn';
import { SchemaDiagramEdgeRenderer } from './schema-diagram-edge.renderer';
import { SchemaDiagramEdgeLayouter } from './schema-diagram-edge.layouter';
import { SchemaDiagramBendpointPreview } from './schema-diagram-bendpoint.preview';
import { SchemaDiagramEdgeConnectionPreview } from './schema-diagram-edge-connection.preview';
import { SchemaDiagramSegmentDragPreview } from './schema-diagram-segment-drag.preview';

export const SchemaDiagramEdgeModule = {
  __depends__: [
    AnchoredConnectionDockingModule,
    OrthogonalConnectionHandlesModule,
    SelfLoopResizeModule
  ],
  __init__: [
    'layouter',
    'edgeRenderer',
    'edgeConnectionPreview',
    'edgeBendpointMove',
    'segmentDragPreview',
  ],
  layouter: ['type', SchemaDiagramEdgeLayouter],
  connectionPreview: ['type', SchemaDiagramBendpointPreview],
  edgeRenderer: ['type', SchemaDiagramEdgeRenderer],
  edgeConnectionPreview: ['type', SchemaDiagramEdgeConnectionPreview],
  edgeBendpointMove: ['type', SchemaDiagramBendpointMoveFn],
  segmentDragPreview: ['type', SchemaDiagramSegmentDragPreview],
} satisfies ModuleDeclaration;
