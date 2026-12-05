import type EventBus from 'diagram-js/lib/core/EventBus';
import type Modeling from 'diagram-js/lib/features/modeling/Modeling';
import type { Shape } from 'diagram-js/lib/model/Types';
import type { Rect } from 'diagram-js/lib/util/Types';
import type { ModuleDeclaration } from 'didi';
import { resizeSelfLoop } from './self-loop.fn';

interface ShapeResizeEvent {
  context: {
    shape: Shape;
    oldBounds: Rect;
  };
}

export class SelfLoopResizeHandler {
  static readonly $inject = ['eventBus', 'modeling'];

  constructor(eventBus: EventBus, modeling: Modeling) {
    // resize the whole loop with its node before diagram-js lays out each of its ends separately
    eventBus.on<ShapeResizeEvent>('commandStack.shape.resize.postExecute', ({ context: { shape, oldBounds } }) => {
      for (const connection of shape.outgoing) {
        if (connection.target === shape) {
          modeling.updateWaypoints(connection, resizeSelfLoop(connection.waypoints, oldBounds, shape));
        }
      }
    });
  }
}

export const SelfLoopResizeModule = {
  __init__: ['selfLoopResize'],
  selfLoopResize: ['type', SelfLoopResizeHandler],
} satisfies ModuleDeclaration;
