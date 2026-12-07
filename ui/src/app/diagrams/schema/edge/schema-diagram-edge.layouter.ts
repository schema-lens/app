import BaseLayouter, { LayoutConnectionHints } from 'diagram-js/lib/layout/BaseLayouter';
import { Connection } from 'diagram-js/lib/model/Types';
import { Point } from 'diagram-js/lib/util/Types';
import { getMid } from 'diagram-js/lib/layout/LayoutUtil';
import { repairConnection } from 'diagram-js/lib/layout/ManhattanLayout';
import { pointDistance, pointsAligned } from 'diagram-js/lib/util/Geometry';
import {
  clampToNode,
  type DockingWaypoint,
  projectToNodePerimeter,
  resolveAnchor,
  resolveRequestedAnchor,
  suspendPin,
} from '../../connection/anchored-waypoint.model';
import {
  getShortestEndSegment,
  isOrthogonalRoute,
  needsSelfLoopLayout,
  routeAvoidsNode,
  routeCrossesNode,
  routesOverlap,
  simplifyRoute,
} from '../../connection/orthogonal-route.fn';
import { defaultSelfLoop } from '../../connection/self-loop.fn';
import { EdgeWaypoint } from '../model/schema-diagram-edge.position';
import { SchemaDiagramNodeShape } from '../node/schema-diagram-node.shape';
import { isEdgeConnection, type SchemaDiagramEdgeConnection } from './schema-diagram-edge.connection';
import { EDGE_MARKER_LENGTH } from './schema-diagram-edge.renderer';
import {
  connectNodesAtCorner,
  connectPinnedEndpoints,
  repairOrthogonalSelfLoopAfterEndpointChange,
} from './schema-diagram-edge-routing.fn';

const ENDPOINT_CHANGE_TOLERANCE = 0.5;

type EdgeDockingHint = Point & { pin?: Point };

export type SchemaLayoutConnectionHints = Omit<LayoutConnectionHints, 'connectionStart' | 'connectionEnd'> & {
  waypoints?: EdgeWaypoint[];
  connectionStart?: EdgeDockingHint | false;
  connectionEnd?: EdgeDockingHint | false;
};

type DockingHint = EdgeDockingHint | false | undefined;

const toPinnedWaypoint = ({ x, y, pin }: EdgeDockingHint): EdgeWaypoint => ({ x, y, anchor: pin });
const isPinHint = (hint: DockingHint): hint is EdgeDockingHint & { pin: Point } => !!hint && !!hint.pin;
const hasMoved = (point: Point, previous: Point) => pointDistance(point, previous) > ENDPOINT_CHANGE_TOLERANCE;
const docksOn = (point: Point, node: SchemaDiagramNodeShape) => !hasMoved(clampToNode(point, node), point);

function layoutUnpinned(source: SchemaDiagramNodeShape, target: SchemaDiagramNodeShape): Point[] {
  const route = repairConnection(source, target, getMid(source), getMid(target), [], { preferredLayouts: ['straight', 'h:h'] });
  return (getShortestEndSegment(route) < EDGE_MARKER_LENGTH && connectNodesAtCorner(source, target)) || route;
}

function layoutEndpoint(hint: DockingHint, previous: DockingWaypoint, node: SchemaDiagramNodeShape): EdgeWaypoint {
  if (isPinHint(hint)) {
    return toPinnedWaypoint(hint);
  }

  const pinned = resolveRequestedAnchor(previous, node);
  return pinned.anchor || !hint ? pinned : { x: hint.x, y: hint.y };
}

function getChangedSelfLoopEndpoint(
  hint: DockingHint,
  previous: DockingWaypoint,
  node: SchemaDiagramNodeShape,
): EdgeWaypoint | undefined {
  if (isPinHint(hint)) {
    return toPinnedWaypoint(hint);
  }

  const pinned = resolveAnchor(previous, node);
  return hasMoved(pinned, previous) ? pinned : undefined;
}

function moveSelfLoopEndpoints(
  waypoints: EdgeWaypoint[],
  node: SchemaDiagramNodeShape,
  hints?: SchemaLayoutConnectionHints,
): EdgeWaypoint[] {
  let route = waypoints;
  const start = getChangedSelfLoopEndpoint(hints?.connectionStart, waypoints[0], node);
  const end = getChangedSelfLoopEndpoint(hints?.connectionEnd, waypoints[waypoints.length - 1], node);

  if (start) {
    route = repairOrthogonalSelfLoopAfterEndpointChange(end ? [...route.slice(0, -1), end] : route, node, true, start);
  }
  if (end) {
    route = repairOrthogonalSelfLoopAfterEndpointChange(route, node, false, end);
  }

  return route;
}

export class SchemaDiagramEdgeLayouter extends BaseLayouter {

  override layoutConnection(connection: Connection, hints?: SchemaLayoutConnectionHints): Point[] {
    if (!isEdgeConnection(connection)) {
      return super.layoutConnection(connection, hints as LayoutConnectionHints | undefined);
    }

    const source = (hints?.source ?? connection.source) as SchemaDiagramNodeShape;
    const target = (hints?.target ?? connection.target) as SchemaDiagramNodeShape;
    const waypoints = hints?.waypoints?.length ? hints.waypoints : connection.waypoints;

    if (source === target) {
      return this.layoutSelfLoop(connection, source, waypoints, hints);
    }
    if (!waypoints || waypoints.length < 2) {
      return layoutUnpinned(source, target);
    }

    const route = this.updateRoute(waypoints, source, target, hints);
    if (route) {
      return route;
    }

    if (isPinHint(hints?.connectionStart) || isPinHint(hints?.connectionEnd)) {
      return waypoints;
    }

    const unpinned = layoutUnpinned(source, target);
    const last = unpinned.length - 1;

    return [
      suspendPin(unpinned[0], waypoints[0]),
      ...unpinned.slice(1, last),
      suspendPin(unpinned[last], waypoints[waypoints.length - 1])
    ];
  }

  routeToPins(connection: SchemaDiagramEdgeConnection, hints?: SchemaLayoutConnectionHints): Point[] | null {
    const { source, target, waypoints } = connection;

    return source === target
      ? this.layoutSelfLoop(connection, source, waypoints, hints)
      : this.updateRoute(waypoints, source, target, hints);
  }

  private updateRoute(
    waypoints: DockingWaypoint[],
    source: SchemaDiagramNodeShape,
    target: SchemaDiagramNodeShape,
    hints?: SchemaLayoutConnectionHints,
  ): Point[] | null {
    const prevStart = waypoints[0];
    const prevEnd = waypoints[waypoints.length - 1];
    const start = layoutEndpoint(hints?.connectionStart, prevStart, source);
    const end = layoutEndpoint(hints?.connectionEnd, prevEnd, target);
    const startChanged = isPinHint(hints?.connectionStart) || hasMoved(start, prevStart);
    const endChanged = isPinHint(hints?.connectionEnd) || hasMoved(end, prevEnd);

    if (!startChanged && !endChanged) {
      return waypoints;
    }

    const preferStraight = waypoints.length === 2 && !start.anchor && !end.anchor && pointsAligned(prevStart, prevEnd);
    const repairHints = {
      connectionStart: startChanged,
      connectionEnd: endChanged,
      preferredLayouts: preferStraight ? ['straight', 'h:h'] : ['h:h'],
      preserveDocking: startChanged ? 'target' : 'source',
    };

    const route = simplifyRoute(repairConnection(source, target, start, end, waypoints, repairHints));
    return this.restorePins(route, start, source, end, target);
  }

  private restorePins(
    route: Point[],
    start: EdgeWaypoint,
    source: SchemaDiagramNodeShape,
    end: EdgeWaypoint,
    target: SchemaDiagramNodeShape,
  ): Point[] | null {
    const last = route.length - 1;

    const keepsEnd = (endpoint: EdgeWaypoint, index: number, node: SchemaDiagramNodeShape, rest: Point[]) =>
      endpoint.anchor
        ? pointDistance(endpoint, route[index]) === 0 && routeAvoidsNode(route, node)
        : docksOn(route[index], node) && !routeCrossesNode(rest, node);

    const dock = (endpoint: EdgeWaypoint, point: Point, node: SchemaDiagramNodeShape) =>
      endpoint.anchor ? endpoint : projectToNodePerimeter(docksOn(point, node) ? point : endpoint, node);

    if (isOrthogonalRoute(route) && keepsEnd(start, 0, source, route.slice(1)) && keepsEnd(end, last, target, route.slice(0, -1))) {
      if (start.anchor) {
        route[0] = start;
      }
      if (end.anchor) {
        route[last] = end;
      }

      return route;
    }

    const detour = connectPinnedEndpoints(dock(start, route[0], source), source, dock(end, route[last], target), target);
    return detour && simplifyRoute(detour);
  }

  private layoutSelfLoop(
    connection: Connection,
    node: SchemaDiagramNodeShape,
    waypoints?: EdgeWaypoint[],
    hints?: SchemaLayoutConnectionHints,
  ): Point[] {
    if (!waypoints || waypoints.length < 2) {
      return this.layoutNewSelfLoop(connection, node);
    }

    const route = moveSelfLoopEndpoints(waypoints, node, hints);
    return needsSelfLoopLayout(node, route) ? this.layoutNewSelfLoop(connection, node) : route;
  }

  private layoutNewSelfLoop(connection: Connection, node: SchemaDiagramNodeShape): Point[] {
    const loops = node.outgoing
      .filter(other => other !== connection && other.target === node)
      .map(other => other.waypoints);

    for (let lane = 0; ; lane++) {
      const route = defaultSelfLoop(node, lane);

      if (!loops.some(loop => routesOverlap(loop, route.slice(1, 3)))) {
        return route;
      }
    }
  }
}
