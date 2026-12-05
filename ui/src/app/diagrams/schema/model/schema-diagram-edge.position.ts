import type { AnchoredWaypointModel } from '../../connection/anchored-waypoint.model';

export type EdgeWaypoint = AnchoredWaypointModel;

export interface SchemaDiagramEdgePosition {
  points: EdgeWaypoint[];
}
