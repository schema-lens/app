import { asTRBL, getMid } from 'diagram-js/lib/layout/LayoutUtil';
import { connectPoints, connectRectangles } from 'diagram-js/lib/layout/ManhattanLayout';
import { pointDistance } from 'diagram-js/lib/util/Geometry';
import type { Axis, Point } from 'diagram-js/lib/util/Types';
import { getAnchor } from '../../connection/anchored-waypoint.model';
import {
  getExtent,
  getNodeSideDirection,
  getSegmentDirection,
  introducesNodeContact,
  leavesNodeSide,
  type ManhattanDirection,
  needsSelfLoopLayout,
  simplifyRoute,
} from '../../connection/orthogonal-route.fn';
import type { EdgeWaypoint } from '../model/schema-diagram-edge.position';
import type { SchemaDiagramNodeShape } from '../node/schema-diagram-node.shape';
import type { SchemaDiagramEdgeConnection } from './schema-diagram-edge.connection';
import { routeAroundNode } from './schema-diagram-edge-routing.fn';

function dockTowardsCorner(node: SchemaDiagramNodeShape, corner: Point, horizontalArrival: boolean): EdgeWaypoint[] {
  const { top, right, bottom, left } = asTRBL(node);
  const mid = getMid(node);

  const start = {
    x: corner.x > left && corner.x < right ? corner.x : mid.x,
    y: corner.y > top && corner.y < bottom ? corner.y : mid.y,
  };
  const target = { ...corner, width: 0, height: 0 };

  const leg = connectRectangles(node, target, start, corner, { preferredLayouts: [horizontalArrival ? 'v:h' : 'h:v'] });
  return leg.map(({ x, y }) => ({ x, y }));
}

function routeFromEndpoint(
  endpoint: EdgeWaypoint,
  node: SchemaDiagramNodeShape,
  horizontal: boolean,
  corner: Point,
): EdgeWaypoint[] | null {
  const [axis, along]: Axis[] = horizontal ? ['x', 'y'] : ['y', 'x'];
  const [min, max] = getExtent(node, axis);
  const [alongMin, alongMax] = getExtent(node, along);

  const position = endpoint.anchor ? endpoint[along] : corner[along];
  const border = corner[axis] < min ? min : corner[axis] > max ? max : undefined;

  if (border === undefined || position <= alongMin || position >= alongMax) {
    return null;
  }

  let docking: EdgeWaypoint = { x: 0, y: 0, [axis]: border, [along]: position };
  if (endpoint.anchor) {
    docking = pointDistance(docking, endpoint) === 0 ? endpoint : { ...docking, anchor: getAnchor(docking, node) };
  }

  return connectPoints(docking, corner, horizontal ? 'h:v' : 'v:h');
}

function bendTowardsCorner(prefix: EdgeWaypoint[], node: SchemaDiagramNodeShape, corner: Point): EdgeWaypoint[] {
  const last = prefix.length - 1;
  const previous = prefix[last];

  const direction = last === 0
    ? getNodeSideDirection(previous, node)
    : getSegmentDirection(prefix[last - 1], previous) === 'h' ? 'v' : 'h';

  return [...prefix.slice(0, last), ...connectPoints(previous, corner, direction === 'h' ? 'h:v' : 'v:h')];
}

function shiftLastSegment(
  prefix: EdgeWaypoint[],
  node: SchemaDiagramNodeShape,
  alignment: ManhattanDirection,
  corner: Point,
): (EdgeWaypoint[] | null)[] {
  const last = prefix.length - 1;
  const previous = prefix[last];

  if (last > 0) {
    const shifted = alignment === 'h' ? { x: previous.x, y: corner.y } : { x: corner.x, y: previous.y };
    return [[...prefix.slice(0, last), shifted, corner]];
  }

  const docked = routeFromEndpoint(previous, node, alignment === 'h', corner);
  return previous.anchor ? [docked] : [docked, dockTowardsCorner(node, corner, alignment === 'h')];
}

function routeToCorner(
  prefix: EdgeWaypoint[],
  node: SchemaDiagramNodeShape,
  oldCorner: Point,
  corner: Point,
  insert: boolean,
): EdgeWaypoint[] | null {
  const alignment = getSegmentDirection(prefix[prefix.length - 1], oldCorner);
  const candidates = [
    ...(insert || !alignment ? [bendTowardsCorner(prefix, node, corner)] : shiftLastSegment(prefix, node, alignment, corner)),
    routeAroundNode(prefix[0], node, corner),
  ];
  const original = [...prefix, oldCorner];

  const degrades = (leg: EdgeWaypoint[]) =>
    introducesNodeContact(leg, original, node) || (!leavesNodeSide(leg, node) && leavesNodeSide(original, node));

  return candidates.find((leg): leg is EdgeWaypoint[] => !!leg && !degrades(leg)) ?? null;
}

function routeSegmentStep(
  { source, target }: SchemaDiagramEdgeConnection,
  prefix: EdgeWaypoint[],
  suffix: EdgeWaypoint[],
  insertAt: Point,
  corner: Point,
): [EdgeWaypoint[] | null, EdgeWaypoint[] | null] {
  const start = prefix[prefix.length - 1];
  const end = suffix[suffix.length - 1];
  const movesBefore = pointDistance(start, insertAt) < pointDistance(insertAt, end);

  return [
    routeToCorner(prefix, source, end, corner, !movesBefore),
    routeToCorner(suffix, target, start, corner, movesBefore)
  ];
}

const ROUNDING = 0.5;

function roundBendpoint(dragged: Point, neighbours: (Point | undefined)[]): Point {
  const round = (axis: Axis) => neighbours.find(point =>
    !!point && Math.abs(point[axis] - dragged[axis]) <= ROUNDING)?.[axis] ?? Math.round(dragged[axis]
  );
  return { x: round('x'), y: round('y') };
}

export function computeOrthogonalBendpointRoute(
  connection: SchemaDiagramEdgeConnection,
  original: EdgeWaypoint[],
  index: number,
  insertAt: Point | undefined,
  dragged: Point,
): EdgeWaypoint[] | null {
  const { source, target } = connection;
  const insert = !!insertAt;
  const corner = roundBendpoint(dragged, [original[index - 1], original[insert ? index : index + 1]]);

  const prefix = original.slice(0, index);
  const suffix = original.slice(insert ? index : index + 1).reverse();

  const [before, after] = insertAt && getSegmentDirection(original[index - 1], original[index])
    ? routeSegmentStep(connection, prefix, suffix, insertAt, corner)
    : [
        routeToCorner(prefix, source, original[index], corner, insert),
        routeToCorner(suffix, target, original[index], corner, insert),
      ];

  if (!before || !after) {
    return null;
  }

  const route = simplifyRoute([...before, ...after.reverse().slice(1)]);
  const crossesNode = [source, target].some(node => introducesNodeContact(route, original, node));
  const collapsesSelfLoop = source === target && needsSelfLoopLayout(source, route);

  return crossesNode || collapsesSelfLoop ? null : route;
}
