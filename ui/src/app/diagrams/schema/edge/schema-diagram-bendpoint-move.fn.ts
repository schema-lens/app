import type EventBus from 'diagram-js/lib/core/EventBus';
import type Modeling from 'diagram-js/lib/features/modeling/Modeling';
import type { Connection, Element } from 'diagram-js/lib/model/Types';
import type { Point } from 'diagram-js/lib/util/Types';
import {
  type DockingWaypoint,
  getAnchor,
  haveSameWaypoints,
  keepSuspendedPins,
  projectToNodePerimeter,
} from '../../connection/anchored-waypoint.model';
import { getNodeSideDirection } from '../../connection/orthogonal-route.fn';
import { computeOrthogonalBendpointRoute } from './schema-diagram-bendpoint-routing.fn';
import { isEdgeConnection, type SchemaDiagramEdgeConnection } from './schema-diagram-edge.connection';
import { createEdgePreview } from './schema-diagram-edge-connection.preview';
import type { SchemaDiagramEdgeLayouter, SchemaLayoutConnectionHints } from './schema-diagram-edge.layouter';

const BEFORE_SNAPPING = 1600;
const AFTER_SNAPPING_BEFORE_RECONNECT = 1150;
const BEFORE_RECONNECT_HOVER = 1100;
const BEFORE_BENDPOINT_MOVE_END = 1050;

export interface BendpointMoveContext {
  connection: Connection;
  type: 'reconnectStart' | 'reconnectEnd' | 'updateWaypoints';
  waypoints: DockingWaypoint[];
  bendpointIndex: number;
  insert: boolean;
  insertAt?: Point;
  draggerGfx: SVGElement;
  source?: Element | null;
  target?: Element | null;
  hover?: Element | null;
  allowed: unknown;
  hints?: Pick<SchemaLayoutConnectionHints, 'connectionStart' | 'connectionEnd'>;
  snapPoints?: BendpointSnapPoints;
}

interface BendpointSnapPoints {
  horizontal: number[];
  vertical: number[];
}

interface BendpointMoveEvent extends Point {
  context: BendpointMoveContext;
  hover: Element | null;
  stopPropagation(): void;
}

const getDraggedEndpoint = ({ connection, type }: BendpointMoveContext) => {
  return isEdgeConnection(connection) && type !== 'updateWaypoints'
    ? { connection, node: type === 'reconnectStart' ? connection.source : connection.target }
    : undefined;
};

function getBendpointSnapPoints(connection: SchemaDiagramEdgeConnection, waypoints: DockingWaypoint[], index: number): BendpointSnapPoints {
  const last = waypoints.length - 1;
  const snapPoints: BendpointSnapPoints = { horizontal: [], vertical: [] };

  for (const neighbour of [index - 1, index + 1]) {
    const point = waypoints[neighbour];
    if (!point) {
      continue;
    }

    const node = neighbour === 0 ? connection.source : neighbour === last ? connection.target : undefined;
    const direction = node && getNodeSideDirection(point, node);
    const { x, y } = point.original ?? point;

    if (direction !== 'h') {
      snapPoints.vertical.push(x);
    }
    if (direction !== 'v') {
      snapPoints.horizontal.push(y);
    }
  }

  return snapPoints;
}

function pinDraggedEndpoint(event: BendpointMoveEvent): SchemaDiagramEdgeConnection | undefined {
  const { context } = event;
  const dragged = getDraggedEndpoint(context);

  if (!dragged) {
    return undefined;
  }

  const { connection, node } = dragged;
  const point = projectToNodePerimeter(event, node);
  const hint = context.type === 'reconnectStart' ? 'connectionStart' : 'connectionEnd';

  context.hints = { ...context.hints, [hint]: { ...point, pin: getAnchor(point, node) } };
  event.x = point.x;
  event.y = point.y;

  return connection;
}

export class SchemaDiagramBendpointMoveFn {
  static readonly $inject = ['eventBus', 'modeling', 'layouter'];

  constructor(
    eventBus: EventBus,
    private readonly modeling: Modeling,
    private readonly layouter: SchemaDiagramEdgeLayouter,
  ) {
    eventBus.on<BendpointMoveEvent>('bendpoint.move.hover', BEFORE_RECONNECT_HOVER, event => {
      const dragged = getDraggedEndpoint(event.context);
      if (dragged && event.hover !== dragged.node) {
        event.hover = null;
      }
    });

    eventBus.on<BendpointMoveEvent>('bendpoint.move.start', ({ context, x, y }) => {
      const { connection, type, waypoints, bendpointIndex, insert } = context;

      if (insert) {
        context.insertAt = { x, y };
      }

      if (type === 'updateWaypoints' && !insert && isEdgeConnection(connection)) {
        context.snapPoints = getBendpointSnapPoints(connection, waypoints, bendpointIndex);
      }
    });

    eventBus.on<BendpointMoveEvent>(['bendpoint.move.move', 'bendpoint.move.end'], BEFORE_SNAPPING, ({ context }) => {
      const dragged = getDraggedEndpoint(context);
      if (dragged) {
        context.hover = dragged.node;
        context.source = dragged.connection.source;
        context.target = dragged.connection.target;
        context.allowed = createEdgePreview(dragged.connection);
      }
    });

    eventBus.on<BendpointMoveEvent>('bendpoint.move.move', AFTER_SNAPPING_BEFORE_RECONNECT, event => {
      pinDraggedEndpoint(event);
    });

    eventBus.on<BendpointMoveEvent>('bendpoint.move.end', AFTER_SNAPPING_BEFORE_RECONNECT, event => {
      const { context } = event;
      const connection = pinDraggedEndpoint(event);
      if (connection && !this.layouter.routeToPins(connection, context.hints)) {
        context.allowed = false;
      }
    });

    eventBus.on<BendpointMoveEvent>('bendpoint.move.end', BEFORE_BENDPOINT_MOVE_END, event =>
      this.commitOrthogonalBendpointMove(event),
    );
  }

  private commitOrthogonalBendpointMove(event: BendpointMoveEvent): void {
    const { context } = event;
    const { connection, waypoints, bendpointIndex, insertAt } = context;
    if (context.type !== 'updateWaypoints' || !context.allowed || !isEdgeConnection(connection)) {
      return;
    }

    event.stopPropagation();
    const route = computeOrthogonalBendpointRoute(connection, waypoints, bendpointIndex, insertAt, event);

    if (route && !haveSameWaypoints(route, waypoints)) {
      this.modeling.updateWaypoints(connection, keepSuspendedPins(route, waypoints));
    }
  }
}

