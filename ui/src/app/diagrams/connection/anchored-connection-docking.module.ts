import type ElementRegistry from 'diagram-js/lib/core/ElementRegistry';
import type EventBus from 'diagram-js/lib/core/EventBus';
import type GraphicsFactory from 'diagram-js/lib/core/GraphicsFactory';
import CroppingConnectionDocking from 'diagram-js/lib/layout/CroppingConnectionDocking';
import { asTRBL } from 'diagram-js/lib/layout/LayoutUtil';
import { pointDistance } from 'diagram-js/lib/util/Geometry';
import type { Connection, Shape } from 'diagram-js/lib/model/Types';
import type { Point, Rect } from 'diagram-js/lib/util/Types';
import type { ModuleDeclaration } from 'didi';
import {
  clampToNode,
  type DockingWaypoint,
  keepSuspendedPin,
  projectToNodePerimeter,
  resolveAnchor,
} from './anchored-waypoint.model';

interface BorderCrossing {
  point: Point;
  segment: number;
}

interface Docking {
  point: DockingWaypoint;
  actual: DockingWaypoint;
  idx: number;
}

function getBorderCrossings(start: Point, end: Point, node: Rect): number[] {
  const { top, right, bottom, left } = asTRBL(node);
  const crossings: number[] = [];

  for (const [axis, along, borders, [min, max]] of [
    ['x', 'y', [left, right], [top, bottom]],
    ['y', 'x', [top, bottom], [left, right]],
  ] as const) {
    const delta = end[axis] - start[axis];

    for (const border of delta ? borders : []) {
      const t = (border - start[axis]) / delta;
      const position = start[along] + t * (end[along] - start[along]);

      if (t >= 0 && t <= 1 && position >= min && position <= max) {
        crossings.push(t);
      }
    }
  }

  return crossings;
}

const isOutsideNode = (point: Point, node: Rect) => pointDistance(point, clampToNode(point, node)) > 0;

function findNodeExit(route: Point[], node: Rect): BorderCrossing | undefined {
  for (let i = 1; i < route.length; i++) {
    const [start, end] = [route[i - 1], route[i]];
    const crossings = isOutsideNode(end, node) ? getBorderCrossings(start, end, node) : [];

    if (crossings.length) {
      const t = Math.max(...crossings);
      return { point: { x: start.x + t * (end.x - start.x), y: start.y + t * (end.y - start.y) }, segment: i - 1 };
    }
  }

  return undefined;
}

const toCroppedEndpoint = ({ point, actual }: Docking, endpoint: DockingWaypoint): DockingWaypoint =>
  keepSuspendedPin({ original: point.original ?? point, ...actual }, endpoint);

export class AnchoredConnectionDocking extends CroppingConnectionDocking {
  static override $inject = ['elementRegistry', 'graphicsFactory', 'eventBus'];

  private keepEnclosedPoints = false;

  constructor(elementRegistry: ElementRegistry, graphicsFactory: GraphicsFactory, eventBus: EventBus) {
    super(elementRegistry, graphicsFactory);

    eventBus.on('connectionSegment.move.start', () => {
      this.keepEnclosedPoints = true;
    });
    eventBus.on('connectionSegment.move.cleanup', () => {
      this.keepEnclosedPoints = false;
    });
  }

  override getCroppedWaypoints(connection: Connection, source?: Shape, target?: Shape): DockingWaypoint[] {
    source ??= connection.source as Shape;
    target ??= connection.target as Shape;

    const { waypoints } = connection;
    const last = waypoints.length - 1;

    const route = [
      resolveAnchor(waypoints[0], source),
      ...waypoints.slice(1, -1),
      resolveAnchor(waypoints[last], target)
    ];

    const start = this.getDockingPoint({ ...connection, waypoints: route }, source, true);
    const end = this.getDockingPoint({ ...connection, waypoints: route }, target);
    const [from, to] = start.idx < end.idx && !this.keepEnclosedPoints ? [start.idx, end.idx] : [0, last];

    return [
      toCroppedEndpoint(start, waypoints[0]),
      ...route.slice(from + 1, to),
      toCroppedEndpoint(end, waypoints[last])
    ];
  }

  override getDockingPoint(connection: Connection, shape: Shape, dockStart?: boolean): Docking {
    const { waypoints } = connection;
    const last = waypoints.length - 1;
    const idx = dockStart ? 0 : last;
    const point = resolveAnchor(waypoints[idx], shape);

    if (point.anchor) {
      return { point, actual: point, idx };
    }

    const exit = findNodeExit(dockStart ? waypoints : [...waypoints].reverse(), shape);
    return {
      point,
      actual: projectToNodePerimeter(exit?.point ?? point, shape),
      idx: exit ? (dockStart ? exit.segment : last - exit.segment) : idx,
    };
  }
}

export const AnchoredConnectionDockingModule = {
  connectionDocking: ['type', AnchoredConnectionDocking],
} satisfies ModuleDeclaration;
