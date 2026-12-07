import type Canvas from 'diagram-js/lib/core/Canvas';
import type ElementFactory from 'diagram-js/lib/core/ElementFactory';
import type GraphicsFactory from 'diagram-js/lib/core/GraphicsFactory';
import ConnectionPreview from 'diagram-js/lib/features/connection-preview/ConnectionPreview';
import type { Injector } from 'didi';
import { computeOrthogonalBendpointRoute } from './schema-diagram-bendpoint-routing.fn';
import type { BendpointMoveContext } from './schema-diagram-bendpoint-move.fn';
import { isEdgeConnection, type SchemaDiagramEdgeConnection } from './schema-diagram-edge.connection';
import type { SchemaDiagramEdgeLayouter } from './schema-diagram-edge.layouter';
import { INVALID_EDGE_DRAG_CLASS } from './schema-diagram-edge.renderer';

type PreviewHints = Parameters<ConnectionPreview['drawPreview']>[2];

export class SchemaDiagramBendpointPreview extends ConnectionPreview {
  private readonly layouter: SchemaDiagramEdgeLayouter | null;

  constructor(injector: Injector, canvas: Canvas, graphicsFactory: GraphicsFactory, elementFactory: ElementFactory) {
    super(injector, canvas, graphicsFactory, elementFactory);
    this.layouter = injector.get<SchemaDiagramEdgeLayouter>('layouter', false) ?? null;
  }

  override drawPreview(context: BendpointMoveContext, canConnect: unknown, hints: PreviewHints): void {
    super.drawPreview(context, canConnect, this.getEdgePreviewHints(context, hints));
  }

  private getEdgePreviewHints(context: BendpointMoveContext, hints: PreviewHints): PreviewHints {
    const { connection, type } = context;
    if (!connection || !isEdgeConnection(connection)) {
      return hints;
    }

    return type === 'reconnectStart' || type === 'reconnectEnd'
      ? this.getPinnedEndpointPreviewHints(context, connection, hints)
      : this.getOrthogonalPreviewHints(context, connection, hints);
  }

  private getOrthogonalPreviewHints(
    context: BendpointMoveContext,
    connection: SchemaDiagramEdgeConnection,
    hints: PreviewHints,
  ): PreviewHints {
    const { draggerGfx, waypoints, bendpointIndex, insertAt } = context;
    if (!hints?.noLayout || !hints.waypoints) {
      return hints;
    }

    const corner = hints.waypoints[bendpointIndex];
    const route = computeOrthogonalBendpointRoute(connection, waypoints, bendpointIndex, insertAt, corner);
    draggerGfx?.classList.toggle(INVALID_EDGE_DRAG_CLASS, !route);

    return { ...hints, waypoints: route ?? waypoints };
  }

  private getPinnedEndpointPreviewHints(
    context: BendpointMoveContext,
    connection: SchemaDiagramEdgeConnection,
    hints: PreviewHints,
  ): PreviewHints {
    if (!this.layouter) {
      return hints;
    }

    const route = this.layouter.routeToPins(connection, context.hints);
    context.draggerGfx.classList.toggle(INVALID_EDGE_DRAG_CLASS, !route);

    return { ...hints, waypoints: route ?? connection.waypoints, noLayout: true };
  }
}
