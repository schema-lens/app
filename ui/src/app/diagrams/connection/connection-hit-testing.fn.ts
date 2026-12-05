import { perpendicularFoot } from 'diagram-js/lib/features/bendpoints/GeometricUtil';
import { roundPoint } from 'diagram-js/lib/layout/LayoutUtil';
import { pointDistance } from 'diagram-js/lib/util/Geometry';
import type { Axis, Point } from 'diagram-js/lib/util/Types';
import { getSegmentDirection, type ManhattanDirection } from './orthogonal-route.fn';

const DEFAULT_BENDPOINT_HIT_RADIUS = 10;
const SEGMENT_DRAGGER_MAX_HIT_HEIGHT = 17;
const SEGMENT_DRAGGER_MIN_HIT_HEIGHT = 4;
const PARALLEL_SEGMENT_OVERLAP_MARGIN = 10;
const PATH_INTERSECTION_MAX_DISTANCE = 15;

interface EdgeIntersection {
  point: Point;
  bendpoint: boolean;
  index: number;
}

interface SegmentHitArea {
  direction: ManhattanDirection;
  min: number;
  max: number;
  height: number;
}

export function getBendpointHitRadius(waypoints: Point[], index: number): number {
  const shortest = Math.min(
    ...[waypoints[index - 1], waypoints[index + 1]]
      .filter(neighbour => !!neighbour)
      .map(neighbour => pointDistance(neighbour, waypoints[index]))
      .filter(length => length > 0),
  );

  return Math.min(DEFAULT_BENDPOINT_HIT_RADIUS, shortest / 3);
}

function getParallelHitHeight(waypoints: Point[], segmentIndex: number, alignment: ManhattanDirection): number {
  const start = waypoints[segmentIndex - 1];
  const end = waypoints[segmentIndex];

  const [mainAxis, crossAxis]: Axis[] = alignment === 'h' ? ['x', 'y'] : ['y', 'x'];
  const minMain = Math.min(start[mainAxis], end[mainAxis]);
  const maxMain = Math.max(start[mainAxis], end[mainAxis]);
  const pos = start[crossAxis];

  let minGap = Infinity;
  for (let i = 1; i < waypoints.length; i++) {
    if (i === segmentIndex) {
      continue;
    }

    const otherStart = waypoints[i - 1];
    const otherEnd = waypoints[i];
    if (getSegmentDirection(otherStart, otherEnd) !== alignment) {
      continue;
    }

    const otherMin = Math.min(otherStart[mainAxis], otherEnd[mainAxis]);
    const otherMax = Math.max(otherStart[mainAxis], otherEnd[mainAxis]);

    if (maxMain >= otherMin - PARALLEL_SEGMENT_OVERLAP_MARGIN && minMain <= otherMax + PARALLEL_SEGMENT_OVERLAP_MARGIN) {
      minGap = Math.min(minGap, Math.abs(otherStart[crossAxis] - pos));
    }
  }

  return Math.min(SEGMENT_DRAGGER_MAX_HIT_HEIGHT, Math.max(SEGMENT_DRAGGER_MIN_HIT_HEIGHT, minGap));
}

export function getSegmentHitArea(waypoints: Point[], index: number): SegmentHitArea | null {
  const start = waypoints[index - 1];
  const end = waypoints[index];

  const direction = getSegmentDirection(start, end);
  if (!direction) {
    return null;
  }

  const along: Axis = direction === 'h' ? 'x' : 'y';
  const [lower, upper] = start[along] <= end[along] ? [index - 1, index] : [index, index - 1];

  const min = waypoints[lower][along] + getBendpointHitRadius(waypoints, lower);
  const max = waypoints[upper][along] - getBendpointHitRadius(waypoints, upper);
  return { direction, min, max, height: getParallelHitHeight(waypoints, index, direction) };
}

function closestPointOnSegment(point: Point, a: Point, b: Point): Point {
  if (a.x === b.x && a.y === b.y) {
    return a;
  }

  const foot = perpendicularFoot(point, [a, b]);
  const axis = a.x === b.x ? 'y' : 'x';

  if (foot[axis] >= Math.min(a[axis], b[axis]) && foot[axis] <= Math.max(a[axis], b[axis])) {
    return foot;
  }

  return pointDistance(point, a) <= pointDistance(point, b) ? a : b;
}

function closestBendpoint(waypoints: Point[], reference: Point): EdgeIntersection | null {
  let closest: EdgeIntersection | null = null;
  let closestDistance = Infinity;

  for (let i = 0; i < waypoints.length; i++) {
    const distance = pointDistance(waypoints[i], reference);

    if (distance <= getBendpointHitRadius(waypoints, i) && distance < closestDistance) {
      closestDistance = distance;
      closest = { point: waypoints[i], bendpoint: true, index: i };
    }
  }

  return closest;
}

function closestSegmentHitArea(waypoints: Point[], reference: Point): EdgeIntersection | null {
  let closest: EdgeIntersection | null = null;
  let closestDistance = Infinity;

  for (let index = 1; index < waypoints.length; index++) {
    const area = getSegmentHitArea(waypoints, index);
    if (!area) {
      continue;
    }

    const [along, across]: Axis[] = area.direction === 'h' ? ['x', 'y'] : ['y', 'x'];
    const position = waypoints[index][across];
    const distance = Math.abs(reference[across] - position);
    const within = reference[along] >= area.min && reference[along] <= area.max && distance <= area.height / 2;

    if (within && distance < closestDistance) {
      closestDistance = distance;
      closest = { point: roundPoint({ ...reference, [across]: position }), bendpoint: false, index };
    }
  }

  return closest;
}

function closestPathPoint(waypoints: Point[], reference: Point): EdgeIntersection | null {
  let closest: { point: Point; distance: number; index: number } | undefined;

  for (let index = 1; index < waypoints.length; index++) {
    const point = closestPointOnSegment(reference, waypoints[index - 1], waypoints[index]);
    const distance = pointDistance(reference, point);

    if (!closest || distance < closest.distance) {
      closest = { point, distance, index };
    }
  }

  return closest && closest.distance <= PATH_INTERSECTION_MAX_DISTANCE
    ? { point: roundPoint(closest.point), bendpoint: false, index: closest.index }
    : null;
}

export function getEdgeIntersection(waypoints: Point[], reference: Point): EdgeIntersection | null {
  return closestBendpoint(waypoints, reference)
    ?? closestSegmentHitArea(waypoints, reference)
    ?? closestPathPoint(waypoints, reference);
}
