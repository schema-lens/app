import { Injectable } from '@angular/core';
import dagre from '@dagrejs/dagre';
import { roundPoint } from 'diagram-js/lib/layout/LayoutUtil';
import { connectPoints, withoutRedundantPoints } from 'diagram-js/lib/layout/ManhattanLayout';
import type { Point, Rect } from 'diagram-js/lib/util/Types';
import { routeAvoidsNode } from './connection/orthogonal-route.fn';
import { defaultSelfLoop } from './connection/self-loop.fn';

export interface LayoutNode {
  id: string;
  width: number;
  height: number;
}

export interface LayoutEdge {
  id: string;
  fromId: string;
  toId: string;
}

export interface LayoutResult {
  nodes: Record<string, Point>;
  edges: Record<string, Point[]>
}

const EDGE_DOCK_INSET = 16;
const BEND_DIRECTIONS = ['v:v', 'h:h', 'v:h', 'h:v'] as const;
type BendDirection = (typeof BEND_DIRECTIONS)[number];

@Injectable({ providedIn: 'root' })
export class DiagramLayoutService {

  layoutDigraph(nodes: LayoutNode[], edges: LayoutEdge[]): LayoutResult {
    const graph = new dagre.graphlib.Graph({ directed: true, multigraph: true, compound: false });
    graph.setGraph({ nodesep: 50, edgesep: 50, ranksep: 75 });
    graph.setDefaultEdgeLabel(() => ({}));

    nodes.forEach(node => graph.setNode(node.id, node));
    edges.forEach(edge => graph.setEdge(edge.fromId, edge.toId, {}, edge.id));

    dagre.layout(graph);

    const laidOutNodesMappings: Record<string, Point> = {};
    const laidOutEdgeMappings: Record<string, Point[]> = {};
    const nodeRects: Record<string, Rect> = {};

    nodes.forEach(({ id, width, height }) => {
      const { x, y } = graph.node(id);
      laidOutNodesMappings[id] = roundPoint({ x: x - width / 2, y: y - height / 2 });
      nodeRects[id] = { ...laidOutNodesMappings[id], width, height };
    });

    const obstacles = Object.values(nodeRects);
    const selfLoopCounts: Record<string, number> = {};

    edges.forEach(({ id, fromId, toId }) => {
      const points = graph.edge({ name: id, v: fromId, w: toId }).points.map(roundPoint);

      if (fromId === toId) {
        const lane = selfLoopCounts[fromId] ?? 0;
        selfLoopCounts[fromId] = lane + 1;
        laidOutEdgeMappings[id] = this.orthogonalizeSelfLoop(points, nodeRects[fromId], lane);
      } else {
        laidOutEdgeMappings[id] = this.orthogonalizeEdge(points, nodeRects[fromId], nodeRects[toId], obstacles);
      }
    });

    return { nodes: laidOutNodesMappings, edges: laidOutEdgeMappings };
  }

  private orthogonalizeSelfLoop(points: Point[], node: Rect, lane: number): Point[] {
    const start = points[0];
    const end = points[points.length - 1];
    const centerX = node.x + node.width / 2;

    if (points.length >= 3 && start.y !== end.y) {
      const outer = points.slice(1, -1).reduce((best, p) =>
        Math.abs(p.x - centerX) > Math.abs(best.x - centerX) ? p : best,
      );

      if (outer.x < node.x || outer.x > node.x + node.width) {
        return withoutRedundantPoints([start, { x: outer.x, y: start.y }, { x: outer.x, y: end.y }, end]);
      }
    }

    return defaultSelfLoop(node, lane);
  }

  private orthogonalizeEdge(dagrePoints: Point[], source: Rect, target: Rect, obstacles: Rect[]): Point[] {
    const points = [
      this.dockOnFacingSide(dagrePoints[0], dagrePoints[1], source),
      ...dagrePoints.slice(1, -1),
      this.dockOnFacingSide(dagrePoints[dagrePoints.length - 1], dagrePoints[dagrePoints.length - 2], target),
    ];

    if (points.length === 3) {
      const [start, middle, end] = points;

      if ((middle.x - start.x) * (end.x - middle.x) >= 0) {
        return withoutRedundantPoints([start, { x: start.x, y: middle.y }, { x: end.x, y: middle.y }, end]);
      }
    }

    return this.routeThroughPoints(points, obstacles);
  }

  private routeThroughPoints(points: Point[], obstacles: Rect[]): Point[] {
    const route = points.slice(0, 1);

    for (let i = 1; i < points.length; i++) {
      const preferred = points.length <= 3 ? 'v:v' : i % 2 === 1 ? 'v:h' : 'h:v';
      route.push(...this.connectAroundObstacles(points[i - 1], points[i], preferred, obstacles).slice(1));
    }

    return withoutRedundantPoints(route);
  }

  private connectAroundObstacles(start: Point, end: Point, preferred: BendDirection, obstacles: Rect[]): Point[] {
    const clear = (leg: Point[]) => obstacles.every(node => routeAvoidsNode(leg, node));
    const preferredLeg = connectPoints(start, end, preferred);

    if (clear(preferredLeg)) {
      return preferredLeg;
    }

    for (const direction of BEND_DIRECTIONS) {
      if (direction !== preferred) {
        const leg = connectPoints(start, end, direction);

        if (clear(leg)) {
          return leg;
        }
      }
    }

    return preferredLeg;
  }

  private dockOnFacingSide(endpoint: Point, towards: Point, node: Rect): Point {
    const inset = Math.min(EDGE_DOCK_INSET, node.width / 2);
    const x = Math.min(Math.max(endpoint.x, node.x + inset), node.x + node.width - inset);
    const y = towards.y > node.y + node.height / 2 ? node.y + node.height : node.y;
    return { x, y };
  }
}
