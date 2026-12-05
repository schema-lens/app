import { Connection } from 'diagram-js/lib/model/Types';
import { SchemaDiagramEdge } from '../model/schema-diagram-edge.model';
import { EdgeWaypoint } from '../model/schema-diagram-edge.position';
import { SchemaDiagramNodeShape } from '../node/schema-diagram-node.shape';

export type SchemaDiagramEdgeType = `edge_${string}`;

export interface SchemaDiagramEdgeConnection extends Connection {
  id: SchemaDiagramEdgeType;
  edge: SchemaDiagramEdge;
  source: SchemaDiagramNodeShape;
  target: SchemaDiagramNodeShape;
  waypoints: EdgeWaypoint[];
}

export const isEdgeConnection = (connection: Connection): connection is SchemaDiagramEdgeConnection => {
  return connection.id.startsWith(`edge_`);
};
