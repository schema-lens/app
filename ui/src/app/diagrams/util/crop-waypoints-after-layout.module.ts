import type EventBus from 'diagram-js/lib/core/EventBus';
import type ConnectionDocking from 'diagram-js/lib/layout/ConnectionDocking';
import type { Connection } from 'diagram-js/lib/model/Types';
import type { Point } from 'diagram-js/lib/util/Types';
import type { ModuleDeclaration } from 'didi';

interface LayoutConnectionCommandEvent {
  context: { connection: Connection };
}

export function cropWaypoints(connectionDocking: ConnectionDocking, connection: Connection): Point[] {
  const cropped: (Point & { original?: Point })[] = connectionDocking.getCroppedWaypoints(connection);
  cropped.forEach(point => delete point.original);
  return cropped;
}

export class CropWaypointsAfterLayoutHandler {
  static readonly $inject = ['eventBus', 'connectionDocking'];

  constructor(eventBus: EventBus, connectionDocking: ConnectionDocking) {
    eventBus.on('commandStack.connection.layout.postExecute', (event: LayoutConnectionCommandEvent) => {
      const connection = event.context.connection;
      connection.waypoints = cropWaypoints(connectionDocking, connection);
    });
  }
}

export const CropWaypointsAfterLayoutModule = {
  __init__: ['cropWaypointsAfterLayout'],
  cropWaypointsAfterLayout: ['type', CropWaypointsAfterLayoutHandler],
} satisfies ModuleDeclaration;
