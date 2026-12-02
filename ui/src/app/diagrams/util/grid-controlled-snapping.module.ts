import type { ModuleDeclaration } from 'didi';
import type Canvas from 'diagram-js/lib/core/Canvas';
import type { Event } from 'diagram-js/lib/core/EventBus';
import GridSnappingModule from 'diagram-js/lib/features/grid-snapping';
import type GridSnapping from 'diagram-js/lib/features/grid-snapping/GridSnapping';
import SnappingModule from 'diagram-js/lib/features/snapping';
import type { SnapPoints } from 'diagram-js/lib/features/snapping/SnapContext';
import Snapping from 'diagram-js/lib/features/snapping/Snapping';

class GridControlledSnapping extends Snapping {
  static override $inject = ['canvas', 'gridSnapping'];

  constructor(canvas: Canvas, private readonly gridSnapping: GridSnapping) {
    super(canvas);
  }

  override snap(event: Event, snapPoints: SnapPoints): void {
    if (this.gridSnapping.isActive()) {
      super.snap(event, snapPoints);
    }
  }
}

export const GridControlledSnappingModule = {
  __depends__: [GridSnappingModule, SnappingModule],
  snapping: ['type', GridControlledSnapping],
} satisfies ModuleDeclaration;
