import { asTRBL, getBoundsMid } from 'diagram-js/lib/layout/LayoutUtil';
import { connectPoints, withoutRedundantPoints } from 'diagram-js/lib/layout/ManhattanLayout';
import { pointDistance, pointInRect } from 'diagram-js/lib/util/Geometry';
import type { Point, Rect } from 'diagram-js/lib/util/Types';
import { clampToNode, getAnchor } from '../../connection/anchored-waypoint.model';
import {
  distanceOutsideSide,
  flipAxis,
  getExtent,
  getNodeSide,
  getNodeSideAxis,
  getSegmentDirection,
  getShortestEndSegment,
  getSideDirection,
  type ManhattanDirection,
  needsSelfLoopLayout,
  type NodeSide,
  OPPOSITE_SIDE,
  outwardSign,
  pathLength,
  reversesAt,
  routeAvoidsNode,
  routeCrossesNode,
  SIDE_ORDER,
} from '../../connection/orthogonal-route.fn';
import { SELF_LOOP_HEIGHT } from '../../connection/self-loop.fn';
import type { EdgeWaypoint } from '../model/schema-diagram-edge.position';
import { EDGE_CORNER_RADIUS, EDGE_MARKER_LENGTH } from './schema-diagram-edge.renderer';

const NODE_ROUTING_MARGIN = EDGE_MARKER_LENGTH + EDGE_CORNER_RADIUS;
const MIN_SELF_LOOP_WIDTH = 2 * EDGE_CORNER_RADIUS;

function connectNodeMiddlesAtCorner(source: Rect, target: Rect, direction: ManhattanDirection): Point[] | null {
  const start = getBoundsMid(source);
  const end = getBoundsMid(target);
  const corner = direction === 'h' ? { x: end.x, y: start.y } : { x: start.x, y: end.y };

  return !pointInRect(corner, source, EDGE_MARKER_LENGTH) && !pointInRect(corner, target, EDGE_MARKER_LENGTH)
    ? [clampToNode(corner, source), corner, clampToNode(corner, target)]
    : null;
}

export function connectNodesAtCorner(source: Rect, target: Rect): Point[] | null {
  const routes = [
    connectNodeMiddlesAtCorner(source, target, 'h'),
    connectNodeMiddlesAtCorner(source, target, 'v')
  ];

  return routes
    .filter((route): route is Point[] => !!route)
    .sort((a, b) => getShortestEndSegment(b) - getShortestEndSegment(a))[0] ?? null;
}

function getGapExitOffset(node: Rect, other: Rect, side: NodeSide): number {
  const along = flipAxis(getNodeSideAxis(side));
  const [min, max] = getExtent(node, along);
  const [otherMin, otherMax] = getExtent(other, along);

  const facing = Math.max(min, otherMin) < Math.min(max, otherMax);
  const gap = outwardSign(side) * (asTRBL(other)[OPPOSITE_SIDE[side]] - asTRBL(node)[side]);

  return facing && gap > 0 && gap < 2 * NODE_ROUTING_MARGIN ? gap / 2 : NODE_ROUTING_MARGIN;
}

export function routeAroundNode(pin: EdgeWaypoint, node: Rect, target: Point, next?: Point, neighbour?: Rect): EdgeWaypoint[] | null {
  if (pointInRect(target, node, 0)) {
    return null;
  }

  const side = getNodeSide(pin, node, target);
  const horizontal = getSideDirection(side) === 'h';
  const direct = connectPoints(pin, target, horizontal ? 'h:v' : 'v:h');
  const exit = getMarginExitPoint(pin, node, side, neighbour ? getGapExitOffset(node, neighbour, side) : NODE_ROUTING_MARGIN);
  const candidates = [direct, [pin, ...connectPoints(exit, target, horizontal ? 'v:h' : 'h:v')]];

  const flanks: NodeSide[] = horizontal ? ['top', 'bottom'] : ['left', 'right'];
  for (const flank of flanks) {
    const corner = getMarginExitPoint(exit, node, flank);
    candidates.push([pin, exit, ...connectPoints(corner, target, horizontal ? 'h:v' : 'v:h')]);
  }

  const routes = candidates.map(withoutRedundantPoints).filter(route => routeAvoidsNode(route, node));

  const reverses = (route: Point[]) =>
    !!next && route.length > 1 && reversesAt(route[route.length - 2], route[route.length - 1], next);

  return routes.sort((a, b) => Number(reverses(a)) - Number(reverses(b)) || pathLength(a) - pathLength(b))[0] ?? null;
}

export function connectPinnedEndpoints(start: EdgeWaypoint, source: Rect, end: EdgeWaypoint, target: Rect): EdgeWaypoint[] | null {
  const startSide = getNodeSide(start, source, end);
  const endSide = getNodeSide(end, target, start);

  const clear = (route: Point[]) => routeAvoidsNode(route, source) && routeAvoidsNode(route, target);
  const direct = connectPoints(start, end, `${getSideDirection(startSide)}:${getSideDirection(endSide)}`);

  if (clear(direct)) {
    return direct;
  }

  const directed = connectPoints(start, end, `${startSide[0]}:${endSide[0]}`);
  if (clear(directed)) {
    return directed;
  }

  const detours = SIDE_ORDER
    .map(side => detourBeyondSide(start, source, end, target, side))
    .filter((route): route is EdgeWaypoint[] => !!route && clear(route));

  return detours.sort((a, b) => pathLength(a) - pathLength(b))[0] ?? null;
}

function detourBeyondSide(
  start: EdgeWaypoint,
  source: Rect,
  end: EdgeWaypoint,
  target: Rect,
  side: NodeSide,
): EdgeWaypoint[] | null {
  const axis = getNodeSideAxis(side);
  const outer = outwardSign(side) < 0 ? Math.min : Math.max;
  const lane = outer(getMarginExitPoint(start, source, side)[axis], getMarginExitPoint(end, target, side)[axis]);

  const a = { x: start.x, y: start.y, [axis]: lane };
  const b = { x: end.x, y: end.y, [axis]: lane };

  const first = routeAroundNode(start, source, a, b, target);
  const last = routeAroundNode(end, target, b, a, source);

  return first && last ? withoutRedundantPoints([...first, ...last.reverse()]) : null;
}

function getMarginExitPoint(point: Point, node: Rect, side: NodeSide, offset = NODE_ROUTING_MARGIN): Point {
  return { x: point.x, y: point.y, [getNodeSideAxis(side)]: asTRBL(node)[side] + outwardSign(side) * offset };
}

function separateSelfLoopEndpoint(endpoint: EdgeWaypoint, other: Point, previous: Point, node: Rect, side: NodeSide): EdgeWaypoint {
  const axis = flipAxis(getNodeSideAxis(side));
  const gap = endpoint[axis] - other[axis];

  if (Math.abs(gap) >= MIN_SELF_LOOP_WIDTH) {
    return endpoint;
  }

  const [min, max] = getExtent(node, axis);
  const direction = Math.sign(gap || previous[axis] - other[axis]) || 1;

  const position = [direction, -direction]
    .map(sign => other[axis] + sign * MIN_SELF_LOOP_WIDTH)
    .find(value => value >= min && value <= max);

  if (position === undefined) {
    return endpoint;
  }

  const separated = { x: endpoint.x, y: endpoint.y, [axis]: position };
  return { ...separated, anchor: getAnchor(separated, node) };
}

function routeSelfLoopOnOneSide(ordered: EdgeWaypoint[], newEndpoint: EdgeWaypoint, node: Rect, side: NodeSide): EdgeWaypoint[] {
  const otherEndpoint = ordered[ordered.length - 1];
  const endpoint = separateSelfLoopEndpoint(newEndpoint, otherEndpoint, ordered[0], node, side);

  const depth = ordered.length === 4 && pointDistance(endpoint, otherEndpoint) > 0
    ? distanceOutsideSide(ordered[2], asTRBL(node), side)
    : 0;

  const offset = Math.max(NODE_ROUTING_MARGIN, depth > 0 ? depth : SELF_LOOP_HEIGHT);
  return [
    endpoint,
    getMarginExitPoint(endpoint, node, side, offset),
    getMarginExitPoint(otherEndpoint, node, side, offset),
    otherEndpoint,
  ];
}

function slideSelfLoopLeg(ordered: EdgeWaypoint[], newEndpoint: EdgeWaypoint, node: Rect): EdgeWaypoint[] | null {
  const [endpoint, corner, ...rest] = ordered;

  const side = getNodeSide(endpoint, node, corner);
  if (!rest.length || getNodeSide(newEndpoint, node, corner) !== side) {
    return null;
  }

  const along = flipAxis(getNodeSideAxis(side));
  const other = ordered[ordered.length - 1];
  const crowded = getNodeSide(other, node, ordered[ordered.length - 2]) === side
    && Math.abs(other[along] - newEndpoint[along]) < MIN_SELF_LOOP_WIDTH;

  const route = [newEndpoint, { ...corner, [along]: newEndpoint[along] }, ...rest];
  const orthogonal = getSegmentDirection(route[0], route[1]) === getSideDirection(side) && !!getSegmentDirection(route[1], route[2]);

  return !crowded && orthogonal && !routeCrossesNode(route, node) && !needsSelfLoopLayout(node, route) ? route : null;
}

function routeSelfLoopAroundNode(
  endpoint: EdgeWaypoint,
  otherOuter: EdgeWaypoint,
  otherEndpoint: EdgeWaypoint,
  node: Rect,
): EdgeWaypoint[] | null {
  const valid = (route: EdgeWaypoint[] | null): route is EdgeWaypoint[] =>
    !!route && !needsSelfLoopLayout(node, route) && !routeCrossesNode(route, node);

  const toOtherOuter = routeAroundNode(endpoint, node, otherOuter, otherEndpoint);
  const joined = toOtherOuter && withoutRedundantPoints([...toOtherOuter, otherEndpoint]);

  if (valid(joined)) {
    return joined;
  }

  const around = routeAroundNode(endpoint, node, otherEndpoint);
  return valid(around) ? around : null;
}

export function repairOrthogonalSelfLoopAfterEndpointChange(
  waypoints: EdgeWaypoint[],
  node: Rect,
  isStart: boolean,
  newEndpoint: EdgeWaypoint,
): EdgeWaypoint[] {
  const ordered = isStart ? [...waypoints] : [...waypoints].reverse();
  const [otherOuter, otherEndpoint] = ordered.slice(-2);
  const newSide = getNodeSide(newEndpoint, node, ordered[1]);

  const route = slideSelfLoopLeg(ordered, newEndpoint, node) ?? (
    newSide === getNodeSide(otherEndpoint, node, otherOuter)
      ? routeSelfLoopOnOneSide(ordered, newEndpoint, node, newSide)
      : routeSelfLoopAroundNode(newEndpoint, otherOuter, otherEndpoint, node)
  );

  if (!route) {
    return [...waypoints];
  }

  return isStart ? route : route.reverse();
}
