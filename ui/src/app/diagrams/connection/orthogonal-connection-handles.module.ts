import type Canvas from 'diagram-js/lib/core/Canvas';
import type EventBus from 'diagram-js/lib/core/EventBus';
import type Bendpoints from 'diagram-js/lib/features/bendpoints/Bendpoints';
import type BendpointMove from 'diagram-js/lib/features/bendpoints/BendpointMove';
import { toCanvasCoordinates } from 'diagram-js/lib/features/bendpoints/BendpointUtil';
import type ConnectionSegmentMove from 'diagram-js/lib/features/bendpoints/ConnectionSegmentMove';
import type Dragging from 'diagram-js/lib/features/dragging/Dragging';
import type InteractionEvents from 'diagram-js/lib/features/interaction-events/InteractionEvents';
import type { Connection } from 'diagram-js/lib/model/Types';
import { getMidPoint } from 'diagram-js/lib/util/Geometry';
import { hasSecondaryModifier, isPrimaryButton } from 'diagram-js/lib/util/Mouse';
import { rotate, translate } from 'diagram-js/lib/util/SvgTransformUtil';
import { event as domEvent } from 'min-dom';
import { attr } from 'tiny-svg';
import type { ModuleDeclaration } from 'didi';
import { getBendpointHitRadius, getEdgeIntersection, getSegmentHitArea } from './connection-hit-testing.fn';
import { getSegmentDirection } from './orthogonal-route.fn';
import type { Point } from 'diagram-js/lib/util/Types';

const AFTER_BENDPOINTS_UPDATE = 500;
const BEFORE_BENDPOINTS_HOVER = 1500;
const BEFORE_BENDPOINTS_MOUSEDOWN = 1100;

interface InteractionEvent {
  element: Connection;
  originalEvent: MouseEvent;
  stopPropagation(): void;
}

function resizeBendpointHitAreas(handles: Element, points: Point[]): void {
  handles.querySelectorAll('.djs-bendpoint:not(.floating)').forEach((handle, i) => {
    handle.setAttribute('data-bendpoint-idx', String(i));
    handle.querySelector('.djs-hit')?.setAttribute('r', String(getBendpointHitRadius(points, i)));
  });
}

function resizeSegmentHitAreas(handles: Element, points: Point[]): void {
  handles.querySelectorAll('[data-segment-idx]').forEach(handle => {
    const i = Number(handle.getAttribute('data-segment-idx'));
    const area = getSegmentHitArea(points, i);
    const hit = handle.querySelector<SVGElement>('.djs-hit');

    if (!hit || !area) {
      return;
    }

    const vertical = area.direction === 'v';
    handle.classList.toggle('horizontal', !vertical);
    handle.classList.toggle('vertical', vertical);
    rotate(hit.parentNode as SVGGElement, vertical ? 90 : 0);

    const mid = getMidPoint(points[i - 1], points[i])[vertical ? 'y' : 'x'];
    attr(hit, { x: area.min - mid, y: -area.height / 2, width: area.max - area.min, height: area.height });
  });
}

export class OrthogonalConnectionHandles {

  static readonly $inject = [
    'eventBus',
    'canvas',
    'bendpoints',
    'interactionEvents',
    'bendpointMove',
    'connectionSegmentMove',
    'dragging',
  ];

  constructor(
    eventBus: EventBus,
    private readonly canvas: Canvas,
    private readonly bendpoints: Bendpoints,
    private readonly interactionEvents: InteractionEvents,
    private readonly bendpointMove: BendpointMove,
    private readonly connectionSegmentMove: ConnectionSegmentMove,
    private readonly dragging: Dragging,
  ) {
    eventBus.on<InteractionEvent>(['connection.changed', 'element.marker.update'], AFTER_BENDPOINTS_UPDATE, ({ element }) =>
      this.adjustHandles(element),
    );
    eventBus.on<InteractionEvent>('element.out', BEFORE_BENDPOINTS_HOVER, event => this.keepHoverWithinEdge(event));
    eventBus.on<InteractionEvent>('element.hover', BEFORE_BENDPOINTS_HOVER, ({ element }) =>
      element.waypoints && canvas.hasMarker(element, 'hover') ? false : undefined,
    );
    eventBus.on<InteractionEvent>('element.mousemove', BEFORE_BENDPOINTS_HOVER, event => this.showHoveredHandle(event));
    eventBus.on<InteractionEvent>('element.mousedown', BEFORE_BENDPOINTS_MOUSEDOWN, event => this.startDrag(event));
    eventBus.on('drag.init', () => {
      domEvent.bind(document, 'mousemove', this.forwardPendingDragMove, true);
    });
    eventBus.on(['drag.start', 'drag.cleanup'], () => {
      domEvent.unbind(document, 'mousemove', this.forwardPendingDragMove, true);
    });
  }

  private readonly forwardPendingDragMove = (event: MouseEvent): void => {
    if (event.target instanceof Element && event.target.closest('.djs-segment-dragger')) {
      this.dragging.move(event, false);
    }
  };

  private adjustHandles(connection: Connection): void {
    if (!connection.waypoints) {
      return;

    }
    const handles = this.bendpoints.getBendpointsContainer(connection, false);
    if (!handles || handles.querySelector('[data-bendpoint-idx]')) {
      return;
    }

    if (!handles.hasAttribute('data-orthogonal-handles')) {
      handles.setAttribute('data-orthogonal-handles', '');
      this.forwardHoverEvents(handles, connection);
    }

    resizeBendpointHitAreas(handles, connection.waypoints);
    resizeSegmentHitAreas(handles, connection.waypoints);
  }

  private forwardHoverEvents(handles: Element, connection: Connection): void {
    for (const type of ['mouseover', 'mouseout'] as const) {
      domEvent.bind(handles, type, (event: MouseEvent) => {
        const related = event.relatedTarget;

        if (!(related instanceof Node && handles.contains(related))) {
          this.interactionEvents.triggerMouseEvent(type, event, connection);
        }

        event.stopPropagation();
      });
    }
  }

  private keepHoverWithinEdge({ element, originalEvent }: InteractionEvent): false | undefined {
    const related = originalEvent?.relatedTarget;
    if (!element.waypoints || !(related instanceof Node)) {
      return undefined;
    }

    const handles = this.bendpoints.getBendpointsContainer(element, false);
    return handles?.contains(related) || this.canvas.getGraphics(element).contains(related) ? false : undefined;
  }

  private showHoveredHandle(event: InteractionEvent): void {
    const { element, originalEvent } = event;

    const handles = element.waypoints && this.bendpoints.getBendpointsContainer(element, false);
    if (!handles) {
      return;
    }

    event.stopPropagation();
    const hit = getEdgeIntersection(element.waypoints, toCanvasCoordinates(this.canvas, originalEvent));
    if (!hit) {
      return;
    }

    const floating = handles.querySelector<SVGGElement>('.floating');
    if (floating) {
      translate(floating, hit.point.x, hit.point.y);
    }

    const dragger = hit.bendpoint ? null : this.bendpoints.getSegmentDragger(hit.index, handles);
    const visual = dragger?.querySelector<SVGElement>('.djs-visual');

    if (dragger && visual) {
      const mid = getMidPoint(element.waypoints[hit.index - 1], element.waypoints[hit.index]);
      const [along, across] = dragger.classList.contains('vertical') ? ['y', 'x'] as const : ['x', 'y'] as const;
      translate(visual, hit.point[along] - mid[along], hit.point[across] - mid[across]);
    }
  }

  private startDrag({ element, originalEvent }: InteractionEvent): true | undefined {
    if (!element.waypoints || !isPrimaryButton(originalEvent)) {
      return undefined;
    }

    const hit = getEdgeIntersection(element.waypoints, toCanvasCoordinates(this.canvas, originalEvent));
    if (!hit) {
      return undefined;
    }

    const segment = !hit.bendpoint && getSegmentDirection(element.waypoints[hit.index - 1], element.waypoints[hit.index]);

    if (segment && !hasSecondaryModifier(originalEvent)) {
      this.connectionSegmentMove.start(originalEvent, element, hit.index);
    } else {
      this.bendpointMove.start(originalEvent, element, hit.index, !hit.bendpoint);
    }

    return true;
  }
}

export const OrthogonalConnectionHandlesModule = {
  __init__: ['orthogonalConnectionHandles'],
  orthogonalConnectionHandles: ['type', OrthogonalConnectionHandles],
} satisfies ModuleDeclaration;
