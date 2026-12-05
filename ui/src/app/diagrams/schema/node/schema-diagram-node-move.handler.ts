import type Canvas from 'diagram-js/lib/core/Canvas';
import type EventBus from 'diagram-js/lib/core/EventBus';
import type { Element } from 'diagram-js/lib/model/Types';
import { isConnection } from 'diagram-js/lib/util/ModelUtil';
import { isNodeElement } from './schema-diagram-node.shape';

export class SchemaDiagramNodeMoveHandler {

  static readonly $inject = ['canvas', 'eventBus'];

  constructor(canvas: Canvas, eventBus: EventBus) {
    // prevent nodes and edges from becoming parents (fixes entity nested in itself error)
    eventBus.on('shape.move.move', (event: { hover: Element | null, hoverGfx: SVGElement | null }) => {
      const hover = event.hover;

      if (hover && (isNodeElement(hover) || isConnection(hover)) && hover.parent) {
        const graphics = canvas.getGraphics(hover.parent.id);
        event.hover = hover.parent;
        event.hoverGfx = graphics;
      }
    });
  }
}
