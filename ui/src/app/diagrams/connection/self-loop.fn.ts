import { roundPoint } from 'diagram-js/lib/layout/LayoutUtil';
import type { Axis, Point, Rect } from 'diagram-js/lib/util/Types';
import { type AnchoredWaypointModel, getPin, resolveAnchor } from './anchored-waypoint.model';

export const SELF_LOOP_HEIGHT = 50;
const SELF_LOOP_LANE_SPACING = 24;

export function defaultSelfLoop({ x, y, width }: Rect, lane = 0): Point[] {
  const offset = lane * SELF_LOOP_LANE_SPACING;
  const start = Math.round(Math.max(x, x + width / 4 - offset));
  const end = Math.round(Math.min(x + width, x + (width * 3) / 4 + offset));
  const height = SELF_LOOP_HEIGHT + offset;

  return [
    { x: start, y },
    { x: start, y: y - height },
    { x: end, y: y - height },
    { x: end, y },
  ];
}

function resizeCoordinate(value: number, oldStart: number, oldSize: number, newStart: number, newSize: number): number {
  if (value < oldStart) {
    return newStart - (oldStart - value);
  }
  if (value > oldStart + oldSize) {
    return newStart + newSize + (value - oldStart - oldSize);
  }
  return newStart + ((value - oldStart) / oldSize) * newSize;
}

function resizePoint(point: AnchoredWaypointModel, oldBounds: Rect, node: Rect): AnchoredWaypointModel {
  const x = resizeCoordinate(point.x, oldBounds.x, oldBounds.width, node.x, node.width);
  const y = resizeCoordinate(point.y, oldBounds.y, oldBounds.height, node.y, node.height);
  return { ...point, ...roundPoint({ x, y }) };
}

const getLegAxis = (endpoint: Point, corner: Point): Axis =>
  Math.abs(endpoint.x - corner.x) <= Math.abs(endpoint.y - corner.y) ? 'x' : 'y';

function straightenEndLeg(
  route: AnchoredWaypointModel[],
  previous: AnchoredWaypointModel[],
  endpointIndex: number,
  cornerIndex: number,
  node: Rect,
): void {
  const axis = getLegAxis(previous[endpointIndex], previous[cornerIndex]);
  const endpoint = route[endpointIndex];
  const corner = route[cornerIndex];

  if (getPin(endpoint)) {
    const pinned = resolveAnchor(endpoint, node);
    route[endpointIndex] = pinned;
    route[cornerIndex] = { ...corner, [axis]: pinned[axis] };
  } else {
    route[endpointIndex] = { ...endpoint, [axis]: corner[axis] };
  }
}

export function resizeSelfLoop(waypoints: AnchoredWaypointModel[], oldBounds: Rect, node: Rect): AnchoredWaypointModel[] {
  const route = waypoints.map(point => resizePoint(point, oldBounds, node));
  const last = route.length - 1;
  straightenEndLeg(route, waypoints, 0, 1, node);
  straightenEndLeg(route, waypoints, last, last - 1, node);
  return route;
}
