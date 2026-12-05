import { asTRBL } from 'diagram-js/lib/layout/LayoutUtil';
import { withoutRedundantPoints } from 'diagram-js/lib/layout/ManhattanLayout';
import { pointDistance, pointsOnLine } from 'diagram-js/lib/util/Geometry';
import type { Axis, Point, Rect, RectTRBL } from 'diagram-js/lib/util/Types';

const NODE_SIDE_TIE_TOLERANCE = 0.5;
const ALIGNMENT_TOLERANCE = 0.5;

export type NodeSide = keyof RectTRBL;
export type ManhattanDirection = 'h' | 'v';

export function getSegmentDirection(start: Point, end: Point): ManhattanDirection | false {
  const dx = Math.abs(end.x - start.x);
  const dy = Math.abs(end.y - start.y);

  if (dy <= ALIGNMENT_TOLERANCE && dx > dy) {
    return 'h';
  }
  return dx <= ALIGNMENT_TOLERANCE && dy > dx ? 'v' : false;
}

export function isOrthogonalRoute(route: Point[]): boolean {
  return route.slice(1).every((end, i) => pointDistance(route[i], end) === 0 || !!getSegmentDirection(route[i], end));
}

export const SIDE_ORDER: readonly NodeSide[] = ['top', 'right', 'bottom', 'left'];
export const OPPOSITE_SIDE: Record<NodeSide, NodeSide> = { top: 'bottom', right: 'left', bottom: 'top', left: 'right' };

export const flipAxis = (axis: Axis): Axis => (axis === 'x' ? 'y' : 'x');

export function getExtent({ x, y, width, height }: Rect, axis: Axis): [number, number] {
  return axis === 'x' ? [x, x + width] : [y, y + height];
}

export function getNodeSideAxis(side: NodeSide): Axis {
  return side === 'left' || side === 'right' ? 'x' : 'y';
}

export const outwardSign = (side: NodeSide) => (side === 'top' || side === 'left' ? -1 : 1);

function interiorRange(start: number, end: number, min: number, max: number): [number, number] | undefined {
  if (start === end) {
    return start > min && start < max ? [0, 1] : undefined;
  }

  const entry = (min - start) / (end - start);
  const exit = (max - start) / (end - start);
  return [Math.min(entry, exit), Math.max(entry, exit)];
}

export function introducesNodeCrossing(route: Point[], original: Point[], node: Rect): boolean {
  return routeCrossesNode(route, node) && !routeCrossesNode(original, node);
}

export function introducesNodeContact(route: Point[], original: Point[], node: Rect): boolean {
  return introducesNodeCrossing(route, original, node)
    || (routeRunsAlongNode(route, node) && !routeRunsAlongNode(original, node));
}

export function routeCrossesNode(waypoints: Point[], node: Rect): boolean {
  const { top, right, bottom, left } = asTRBL(node);

  return waypoints.slice(1).some((end, index) => {
    const start = waypoints[index];
    const x = interiorRange(start.x, end.x, left, right);
    const y = interiorRange(start.y, end.y, top, bottom);
    return !!x && !!y && Math.max(0, x[0], y[0]) < Math.min(1, x[1], y[1]);
  });
}

export function routeAvoidsNode(route: Point[], node: Rect): boolean {
  return !routeCrossesNode(route, node) && !routeRunsAlongNode(route, node);
}

const rangesOverlap = (a: number, b: number, min: number, max: number) =>
  Math.min(Math.max(a, b), max) > Math.max(Math.min(a, b), min);

function routeRunsAlongNode(waypoints: Point[], node: Rect): boolean {
  const bounds = asTRBL(node);

  return waypoints.slice(1).some((end, index) => {
    const start = waypoints[index];

    return SIDE_ORDER.some(side => {
      const axis = getNodeSideAxis(side);
      const along = flipAxis(axis);
      const [min, max] = getExtent(node, along);
      return start[axis] === bounds[side] && end[axis] === bounds[side] && rangesOverlap(start[along], end[along], min, max);
    });
  });
}

function segmentsOverlap(a: Point, b: Point, c: Point, d: Point): boolean {
  const direction = getSegmentDirection(a, b);
  if (!direction || direction !== getSegmentDirection(c, d)) {
    return false;
  }

  const axis = direction === 'h' ? 'y' : 'x';
  const along = flipAxis(axis);
  const [min, max] = [Math.min(c[along], d[along]), Math.max(c[along], d[along])];

  return Math.abs(a[axis] - c[axis]) <= ALIGNMENT_TOLERANCE && rangesOverlap(a[along], b[along], min, max);
}

export function routesOverlap(a: Point[], b: Point[]): boolean {
  return a.slice(1).some((end, i) =>
    b.slice(1).some((other, j) => segmentsOverlap(a[i], end, b[j], other))
  );
}

export function distanceOutsideSide(point: Point, bounds: RectTRBL, side: NodeSide): number {
  return outwardSign(side) * (point[getNodeSideAxis(side)] - bounds[side]);
}

export function getNodeSide(point: Point, node: Rect, towards?: Point): NodeSide {
  const bounds = asTRBL(node);
  let bestSide: NodeSide = 'top';
  let bestDist = Infinity;

  for (const side of SIDE_ORDER) {
    const dist = Math.abs(distanceOutsideSide(point, bounds, side));
    if (dist < bestDist - NODE_SIDE_TIE_TOLERANCE) {
      bestDist = dist;
      bestSide = side;
    } else if (towards && Math.abs(dist - bestDist) <= NODE_SIDE_TIE_TOLERANCE && distanceOutsideSide(towards, bounds, side) > 0) {
      bestSide = side;
    }
  }

  return bestSide;
}

export function getSideDirection(side: NodeSide): ManhattanDirection {
  return getNodeSideAxis(side) === 'x' ? 'h' : 'v';
}

export function getNodeSideDirection(point: Point, node: Rect): ManhattanDirection {
  return getSideDirection(getNodeSide(point, node));
}

export function leavesNodeSide(route: Point[], node: Rect): boolean {
  const [endpoint, next] = withoutRedundantPoints([...route]);
  return !next || getSegmentDirection(endpoint, next) === getSideDirection(getNodeSide(endpoint, node, next));
}

function isRedundantBend(previous: Point, point: Point, next: Point): boolean {
  return pointDistance(previous, next) === 0 || pointsOnLine(previous, next, point, 0);
}

export function simplifyRoute<T extends Point>(route: T[]): T[] {
  const points = [...route];
  let i = 1;

  while (i < points.length - 1) {
    if (isRedundantBend(points[i - 1], points[i], points[i + 1])) {
      points.splice(i, 1);
      i = Math.max(1, i - 1);
    } else {
      i++;
    }
  }

  return points;
}

export function haveSamePoints(a: Point[], b: Point[]): boolean {
  return a.length === b.length && a.every((point, i) => pointDistance(point, b[i]) === 0);
}

export function pathLength(points: Point[]): number {
  return points.slice(1).reduce((length, p, i) => length + pointDistance(points[i], p), 0);
}

export function reversesAt(previous: Point, turn: Point, next: Point): boolean {
  const direction = getSegmentDirection(previous, turn);

  return !!direction
    && direction === getSegmentDirection(turn, next)
    && (turn.x - previous.x) * (next.x - turn.x) + (turn.y - previous.y) * (next.y - turn.y) < 0;
}

export function routeDoublesBack(route: Point[]): boolean {
  const points = route.filter((point, i) => i === 0 || pointDistance(point, route[i - 1]) > 0);
  return points.slice(2).some((next, i) => reversesAt(points[i], points[i + 1], next));
}

function segmentsTouch(a: Point, b: Point, c: Point, d: Point): boolean {
  return Math.max(Math.min(a.x, b.x), Math.min(c.x, d.x)) <= Math.min(Math.max(a.x, b.x), Math.max(c.x, d.x))
    && Math.max(Math.min(a.y, b.y), Math.min(c.y, d.y)) <= Math.min(Math.max(a.y, b.y), Math.max(c.y, d.y));
}

function routeTouchesItself(waypoints: Point[]): boolean {
  return waypoints.slice(1).some((end, i) =>
    waypoints.slice(i + 3).some((other, j) => segmentsTouch(waypoints[i], end, waypoints[i + j + 2], other)),
  );
}

export function needsSelfLoopLayout(node: Rect, waypoints: Point[]): boolean {
  const { top, right, bottom, left } = asTRBL(node);
  const outside = waypoints.slice(1, -1).some(({ x, y }) => x < left || x > right || y < top || y > bottom);
  return !outside || routeDoublesBack(waypoints) || routeTouchesItself(waypoints);
}

export function getShortestEndSegment(route: Point[]): number {
  const last = route.length - 1;
  return Math.min(pointDistance(route[0], route[1]), pointDistance(route[last - 1], route[last]));
}
