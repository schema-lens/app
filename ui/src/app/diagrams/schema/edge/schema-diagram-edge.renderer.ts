import BaseRenderer from 'diagram-js/lib/draw/BaseRenderer';
import type { Connection } from 'diagram-js/lib/model/Types';
import type EventBus from 'diagram-js/lib/core/EventBus';
import { getMidPoint, pointDistance } from 'diagram-js/lib/util/Geometry';
import { createLine } from 'diagram-js/lib/util/RenderUtil';
import type { Point } from 'diagram-js/lib/util/Types';
import { append as svgAppend, create as svgCreate } from 'tiny-svg';
import { isEdgeConnection, SchemaDiagramEdgeConnection } from './schema-diagram-edge.connection';
import { EDGE_TYPE_ONE_TO_ONE, SchemaDiagramEdge } from '../model/schema-diagram-edge.model';

const EDGE_CLASS = 'schema-diagram__edge';
const EDGE_NON_IDENTIFYING_CLASS = 'non-identifying';
export const INVALID_EDGE_DRAG_CLASS = 'invalid-edge-drag';
export const EDGE_CORNER_RADIUS = 16;
export const EDGE_MARKER_LENGTH = 16;
const EDGE_MARKER_VIEWBOX_WIDTH = 8;

const EDGE_ONE_SIDE_MARKER_CLASS = 'schema-diagram__edge__one-side';
const EDGE_MANY_SIDE_MARKER_CLASS = 'schema-diagram__edge__many-side';

const markerAttributes = (viewBoxHeight: number) => ({
  orient: 'auto-start-reverse',
  markerUnits: 'userSpaceOnUse',
  viewBox: `0 0 ${EDGE_MARKER_VIEWBOX_WIDTH} ${viewBoxHeight}`,
  markerWidth: String(EDGE_MARKER_LENGTH),
  markerHeight: String((EDGE_MARKER_LENGTH / EDGE_MARKER_VIEWBOX_WIDTH) * viewBoxHeight),
  refX: String(EDGE_MARKER_VIEWBOX_WIDTH),
  refY: String(viewBoxHeight / 2),
});

const pointTowards = (from: Point, to: Point, distance: number): Point => {
  const ratio = Math.min(1, distance / pointDistance(from, to));
  return { x: from.x + (to.x - from.x) * ratio, y: from.y + (to.y - from.y) * ratio };
};

function withStraightEnds(waypoints: Point[]): Point[] {
  const [start, next] = waypoints;
  const [end, previous] = waypoints.slice(-2).reverse();
  if (waypoints.length < 3 || !pointDistance(start, next) || !pointDistance(end, previous)) {
    return [...waypoints];
  }

  const startSplit = pointTowards(start, next, EDGE_MARKER_LENGTH);
  const endSplit = pointTowards(end, previous, EDGE_MARKER_LENGTH);
  return [start, startSplit, startSplit, ...waypoints.slice(1, -1), endSplit, endSplit, end];
}

function withSplitShortSegments(waypoints: Point[]): Point[] {
  return waypoints.flatMap((point, i) => {
    const next = waypoints[i + 1];
    const betweenCorners = i > 0 && i < waypoints.length - 2;

    return betweenCorners && pointDistance(point, next) < 2 * EDGE_CORNER_RADIUS
      ? [point, getMidPoint(point, next)]
      : [point];
  });
}

export class SchemaDiagramEdgeRenderer extends BaseRenderer {

  static readonly $inject = ['eventBus'];

  constructor(eventBus: EventBus) {
    super(eventBus, 1500);
  }

  override canRender(connection: Connection): boolean {
    return isEdgeConnection(connection);
  }

  override drawConnection(visuals: SVGElement, connection: SchemaDiagramEdgeConnection): SVGElement {
    const { id, edge } = connection;
    const defs = svgCreate('defs');
    svgAppend(visuals, defs);

    const parentMarkerId = `${id}__parent`;
    const childMarkerId = `${id}__child`;
    this.appendOneSideMarker(defs, parentMarkerId, edge.mandatory);

    if (edge.type === EDGE_TYPE_ONE_TO_ONE) {
      this.appendOneSideMarker(defs, childMarkerId);
    } else {
      this.appendManySideMarker(defs, childMarkerId);
    }

    svgAppend(visuals, createLine(withStraightEnds(withSplitShortSegments(connection.waypoints)), {
      class: this.computeEdgeClasses(connection.edge).join(' '),
      markerStart: `url(#${parentMarkerId})`,
      markerEnd: `url(#${childMarkerId})`,
    }, EDGE_CORNER_RADIUS));

    return visuals;
  }

  private appendOneSideMarker(defs: SVGDefsElement, id: string, mandatory = true): void {
    const marker = svgCreate('marker', {
      id,
      class: EDGE_ONE_SIDE_MARKER_CLASS,
      ...markerAttributes(8),
    });

    if (!mandatory) {
      svgAppend(marker, svgCreate('circle', { cx: '4', cy: '4', r: '2' }));
    }

    svgAppend(marker, svgCreate('line', { x1: '1', x2: '1', y1: '0', y2: '8' }));
    svgAppend(defs, marker);
  }

  private appendManySideMarker(defs: SVGDefsElement, id: string): void {
    const marker = svgCreate('marker', {
      id,
      class: EDGE_MANY_SIDE_MARKER_CLASS,
      ...markerAttributes(10),
    });

    svgAppend(marker, svgCreate('line', { y1: '5', x2: '8', y2: '1' }));
    svgAppend(marker, svgCreate('line', { y1: '5', x2: '8', y2: '5' }));
    svgAppend(marker, svgCreate('line', { y1: '5', x2: '8', y2: '9' }));
    svgAppend(defs, marker);
  }

  private computeEdgeClasses(edge: SchemaDiagramEdge): string[] {
    return edge.identifying ? [EDGE_CLASS] : [EDGE_CLASS, EDGE_NON_IDENTIFYING_CLASS];
  }
}
