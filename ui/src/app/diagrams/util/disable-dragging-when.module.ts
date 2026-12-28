import type EventBus from 'diagram-js/lib/core/EventBus';
import type { ModuleDeclaration } from 'didi';

const HIGH_PRIORITY = 5000;

/** Every interaction that changes elements (move, resize, bendpoints, segments, connect) starts as a drag. */
export class DisableDraggingWhenHandler {
  static readonly $inject = ['eventBus', 'disableDraggingWhenPredicate'];

  constructor(eventBus: EventBus, predicate: () => boolean) {
    eventBus.on('drag.init', HIGH_PRIORITY, () => predicate() ? false : undefined);
  }
}

export class DisableDraggingWhenModuleFactory {

  static when(predicate: () => boolean): ModuleDeclaration {
    return {
      __init__: ['disableDraggingWhen'],
      disableDraggingWhen: ['type', DisableDraggingWhenHandler],
      disableDraggingWhenPredicate: ['value', predicate],
    };
  }
}
