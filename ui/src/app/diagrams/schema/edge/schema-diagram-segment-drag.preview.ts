import type EventBus from 'diagram-js/lib/core/EventBus';
import type GraphicsFactory from 'diagram-js/lib/core/GraphicsFactory';
import type Modeling from 'diagram-js/lib/features/modeling/Modeling';
import type { Connection } from 'diagram-js/lib/model/Types';
import { pointDistance, pointInRect } from 'diagram-js/lib/util/Geometry';
import type { Axis, Point, Rect } from 'diagram-js/lib/util/Types';
import {
  clampToNode,
  type DockingWaypoint,
  getAnchor,
  getPin,
  haveSameWaypoints,
  keepSuspendedPins,
  resolveAnchor,
  withoutDockingReferences,
} from '../../connection/anchored-waypoint.model';
import {
  flipAxis,
  getExtent,
  getSegmentDirection,
  haveSamePoints,
  introducesNodeCrossing,
  needsSelfLoopLayout,
  routeCrossesNode,
  simplifyRoute,
} from '../../connection/orthogonal-route.fn';
import type { EdgeWaypoint } from '../model/schema-diagram-edge.position';
import type { SchemaDiagramNodeShape } from '../node/schema-diagram-node.shape';
import { isEdgeConnection, type SchemaDiagramEdgeConnection } from './schema-diagram-edge.connection';
import { INVALID_EDGE_DRAG_CLASS } from './schema-diagram-edge.renderer';
import { routeAroundNode } from './schema-diagram-edge-routing.fn';

const BEFORE_SNAPPING_SEGMENT_START = 1600;
const AFTER_SNAPPING_SEGMENT_MOVE = 1100;
const BEFORE_SEGMENT_MOVE = 1100;
const AFTER_SEGMENT_MOVE = 900;

interface SegmentDragContext {
  connection: Connection;
  axis: Axis;
  segmentStartIndex: number;
  segmentEndIndex: number;
  newSegmentStartIndex?: number;
  segmentStart: Point;
  segmentEnd: Point;
  originalWaypoints: EdgeWaypoint[];
  newWaypoints: EdgeWaypoint[];
  draggerGfx: SVGElement;
  adjustedWaypoints?: EdgeWaypoint[] | null;
}

interface SegmentDragEvent extends Point {
  connectionGfx: SVGElement;
  context: SegmentDragContext;
  dx: number;
  dy: number;
  snapped?: Partial<Record<Axis, boolean>>;
  stopPropagation(): void;
}

function getUnpinnedSegmentDocking(point: Point, node: Rect, moveAxis: Axis): Point {
  const inverseAxis = flipAxis(moveAxis);
  const [min, max] = getExtent(node, inverseAxis);
  return { x: point.x, y: point.y, [inverseAxis]: Math.min(max - 1, Math.max(min + 1, point[inverseAxis])) };
}

function routeSegmentLeg(
  node: SchemaDiagramNodeShape | undefined,
  original: EdgeWaypoint[],
  preview: EdgeWaypoint[],
  index: number,
  dragged: Point,
  farCorner: Point,
): EdgeWaypoint[] | null {
  if (!node) {
    return preview;
  }

  const exit = clampToNode(farCorner, node);

  if (index === 0 && pointDistance(dragged, clampToNode(dragged, node)) === 0 && pointDistance(exit, farCorner) > 0) {
    return [{ ...exit, anchor: getAnchor(exit, node) }];
  }

  const pin = resolveAnchor(original[0], node);
  const leg = [pin, ...original.slice(1, index), dragged];
  const crossesNode = routeCrossesNode([dragged, farCorner], node);

  if (!crossesNode && !routeCrossesNode(leg, node)) {
    return leg;
  }

  return pointInRect(dragged, node, 0) || crossesNode
    ? routeAroundNode(pin, node, farCorner, original[index + 2])
    : routeAroundNode(pin, node, dragged, farCorner);
}

function getMovedSegmentEnds(
  { context, dx, dy }: SegmentDragEvent,
  source?: SchemaDiagramNodeShape,
  target?: SchemaDiagramNodeShape,
): [Point, Point] {
  const { originalWaypoints, axis, segmentStartIndex, segmentEndIndex } = context;
  const delta = axis === 'x' ? dx : dy;
  const move = (point: Point) => ({ x: point.x, y: point.y, [axis]: point[axis] + delta });
  const last = originalWaypoints.length - 1;

  return [
    move(segmentStartIndex === 0 && source ? context.segmentStart : originalWaypoints[segmentStartIndex]),
    move(segmentEndIndex === last && target ? context.segmentEnd : originalWaypoints[segmentEndIndex]),
  ];
}

const getPinnedNode = (node: SchemaDiagramNodeShape, point: DockingWaypoint) => (getPin(point) ? node : undefined);

function needsPinnedRoute(context: SegmentDragContext, source?: SchemaDiagramNodeShape, target?: SchemaDiagramNodeShape): boolean {
  const { originalWaypoints, newWaypoints, segmentStartIndex, segmentEndIndex } = context;
  const last = originalWaypoints.length - 1;

  const losesPin = (node: SchemaDiagramNodeShape | undefined, index: number, originalIndex: number) => !!node && (
    !newWaypoints[index].anchor
      || pointDistance(newWaypoints[index], originalWaypoints[originalIndex]) !== 0
      || introducesNodeCrossing(newWaypoints, originalWaypoints, node)
  );

  return (!!source && segmentStartIndex === 0)
    || (!!target && segmentEndIndex === last)
    || losesPin(source, 0, 0)
    || losesPin(target, newWaypoints.length - 1, last);
}

function routeSegmentDrag(event: SegmentDragEvent, connection: SchemaDiagramEdgeConnection): EdgeWaypoint[] | null {
  const { context } = event;
  const { originalWaypoints, newWaypoints, segmentStartIndex, segmentEndIndex } = context;

  const last = originalWaypoints.length - 1;
  const source = getPinnedNode(connection.source, originalWaypoints[0]);
  const target = getPinnedNode(connection.target, originalWaypoints[last]);

  if (!needsPinnedRoute(context, source, target)) {
    return simplifyRoute(newWaypoints);
  }

  const [near, far] = getMovedSegmentEnds(event, source, target);
  const split = (context.newSegmentStartIndex ?? segmentStartIndex) + 1;
  const prefix = routeSegmentLeg(source, originalWaypoints, newWaypoints.slice(0, split), segmentStartIndex, near, far);
  const suffix = routeSegmentLeg(
    target,
    [...originalWaypoints].reverse(),
    newWaypoints.slice(split).reverse(),
    last - segmentEndIndex,
    far,
    near,
  );

  return prefix && suffix ? simplifyRoute([...prefix, ...suffix.reverse()]) : null;
}

function moveSegmentOntoSnap(event: SegmentDragEvent): void {
  const { connection, axis, segmentStart } = event.context;

  if (isEdgeConnection(connection) && event.snapped?.[axis]) {
    event[axis === 'x' ? 'dx' : 'dy'] = event[axis] - segmentStart[axis];
  }
}

export class SchemaDiagramSegmentDragPreview {
  static readonly $inject = ['eventBus', 'graphicsFactory', 'modeling'];

  constructor(
    eventBus: EventBus,
    private readonly graphicsFactory: GraphicsFactory,
    private readonly modeling: Modeling,
  ) {
    eventBus.on<SegmentDragEvent>('connectionSegment.move.start', BEFORE_SNAPPING_SEGMENT_START, ({ context }) =>
      this.initializeSegmentEndpoints(context),
    );
    eventBus.on<SegmentDragEvent>('connectionSegment.move.move', AFTER_SNAPPING_SEGMENT_MOVE, event => moveSegmentOntoSnap(event));
    eventBus.on<SegmentDragEvent>('connectionSegment.move.move', AFTER_SEGMENT_MOVE, event => this.updatePreview(event));
    eventBus.on<SegmentDragEvent>('connectionSegment.move.end', BEFORE_SEGMENT_MOVE, event => this.finishDrag(event));
  }

  private initializeSegmentEndpoints(context: SegmentDragContext): void {
    const { connection, segmentStartIndex, segmentEndIndex } = context;

    if (!isEdgeConnection(connection)) {
      return;
    }

    const { source, target, waypoints } = connection;
    const direction = getSegmentDirection(waypoints[segmentStartIndex], waypoints[segmentEndIndex]);

    if (direction) {
      context.axis = direction === 'h' ? 'y' : 'x';
    }

    const { axis } = context;
    const docking = (point: DockingWaypoint, node: SchemaDiagramNodeShape) =>
      point.anchor ? resolveAnchor(point, node) : getUnpinnedSegmentDocking(point, node, axis);

    if (segmentStartIndex === 0) {
      context.segmentStart = docking(waypoints[0], source);
    }

    if (segmentEndIndex === waypoints.length - 1) {
      context.segmentEnd = docking(waypoints[segmentEndIndex], target);
    }
  }

  private updatePreview(event: SegmentDragEvent): void {
    const { context, connectionGfx } = event;
    const { connection, originalWaypoints, draggerGfx } = context;

    if (!isEdgeConnection(connection)) {
      return;
    }

    const { source, target } = connection;
    const route = routeSegmentDrag(event, connection);

    const invalid = route === null
      || [source, target].some(node => introducesNodeCrossing(route, originalWaypoints, node))
      || (source === target && needsSelfLoopLayout(source, route));

    context.adjustedWaypoints = invalid ? null : route;
    draggerGfx.classList.toggle(INVALID_EDGE_DRAG_CLASS, invalid);

    // diagram-js has already drawn its own route, which usually has the same points
    const drawn = connection.waypoints;
    connection.waypoints = invalid ? originalWaypoints : route;

    if (!haveSamePoints(connection.waypoints, drawn)) {
      this.graphicsFactory.update('connection', connection, connectionGfx);
    }
  }

  private finishDrag(event: SegmentDragEvent): void {
    const { connection, originalWaypoints, adjustedWaypoints } = event.context;
    if (adjustedWaypoints === undefined) {
      return;
    }

    event.stopPropagation();
    connection.waypoints = originalWaypoints;

    if (adjustedWaypoints && !haveSameWaypoints(adjustedWaypoints, originalWaypoints)) {
      this.modeling.updateWaypoints(connection, withoutDockingReferences(keepSuspendedPins(adjustedWaypoints, originalWaypoints)));
    }
  }
}
