import { asTRBL } from 'diagram-js/lib/layout/LayoutUtil';
import { pointDistance } from 'diagram-js/lib/util/Geometry';
import type { Point, Rect } from 'diagram-js/lib/util/Types';

export interface AnchoredWaypointModel extends Point {
  anchor?: Point | null;
  // a pin the drawn route can't use right now (e.g. while its nodes overlap), the next layout should restore it
  suspendedAnchor?: Point;
}

export interface DockingWaypoint extends AnchoredWaypointModel {
  original?: AnchoredWaypointModel;
}

export function clampToNode(point: Point, bounds: Rect): Point {
  const { top, right, bottom, left } = asTRBL(bounds);
  return { x: Math.min(right, Math.max(left, point.x)), y: Math.min(bottom, Math.max(top, point.y)) };
}

export function projectToNodePerimeter(point: Point, bounds: Rect): Point {
  const { top, right, bottom, left } = asTRBL(bounds);
  const { x, y } = clampToNode(point, bounds);
  const nearestSideX = x - left <= right - x ? left : right;
  const nearestSideY = y - top <= bottom - y ? top : bottom;

  return Math.abs(x - nearestSideX) <= Math.abs(y - nearestSideY)
    ? { x: nearestSideX, y }
    : { x, y: nearestSideY };
}

export function getAnchor(point: Point, node: Rect): Point {
  return { x: (point.x - node.x) / node.width, y: (point.y - node.y) / node.height };
}

export const getPin = (point: DockingWaypoint): Point | null | undefined => point.anchor ?? point.original?.anchor;

const getSuspendedPin = (point: DockingWaypoint): Point | undefined =>
  getPin(point) ? undefined : point.suspendedAnchor ?? point.original?.suspendedAnchor;

const getRequestedPin = (point: DockingWaypoint): Point | null | undefined => getPin(point) ?? getSuspendedPin(point);

const toWaypoint = ({ x, y }: Point, anchor?: Point | null, suspendedAnchor?: Point): AnchoredWaypointModel =>
  anchor ? { x, y, anchor } : suspendedAnchor ? { x, y, suspendedAnchor } : { x, y };

export const suspendPin = (point: Point, requested: DockingWaypoint): AnchoredWaypointModel =>
  toWaypoint(point, undefined, getRequestedPin(requested) ?? undefined);

export function keepSuspendedPin<T extends DockingWaypoint>(point: T, previous: DockingWaypoint): T {
  const suspendedAnchor = getPin(point) ? undefined : getSuspendedPin(previous);
  return suspendedAnchor ? { ...point, suspendedAnchor } : point;
}

export const keepSuspendedPins = <T extends DockingWaypoint>(route: T[], previous: DockingWaypoint[]): T[] => [
  keepSuspendedPin(route[0], previous[0]),
  ...route.slice(1, -1),
  keepSuspendedPin(route[route.length - 1], previous[previous.length - 1]),
];

export const withoutDockingReferences = (route: DockingWaypoint[]): AnchoredWaypointModel[] =>
  route.map(point => toWaypoint(point, getPin(point), getSuspendedPin(point)));

export const withRequestedPins = (route: DockingWaypoint[]): AnchoredWaypointModel[] =>
  route.map(point => toWaypoint(point, getRequestedPin(point)));

const haveSamePin = (a: Point | null | undefined, b: Point | null | undefined) =>
  a && b ? a.x === b.x && a.y === b.y : !a === !b;

export const haveSameWaypoints = (a: DockingWaypoint[], b: DockingWaypoint[]): boolean =>
  a.length === b.length && a.every((point, i) => pointDistance(point, b[i]) === 0 && haveSamePin(getPin(point), getPin(b[i])));

export function resolveAnchor(point: DockingWaypoint, node: Rect): AnchoredWaypointModel {
  const anchor = getPin(point);
  if (!anchor) {
    return point;
  }

  const position = { x: node.x + anchor.x * node.width, y: node.y + anchor.y * node.height };
  return { ...projectToNodePerimeter(position, node), anchor };
}

export function resolveRequestedAnchor(point: DockingWaypoint, node: Rect): AnchoredWaypointModel {
  const anchor = getRequestedPin(point);
  return anchor ? resolveAnchor({ x: point.x, y: point.y, anchor }, node) : point;
}
