import RuleProvider from 'diagram-js/lib/features/rules/RuleProvider';
import { Connection } from 'diagram-js/lib/model/Types';
import { isEdgeConnection } from './schema-diagram-edge.connection';

export const createEdgePreview = (connection: Connection) =>
  isEdgeConnection(connection) ? { id: 'edge_preview', edge: connection.edge } : undefined;

export class SchemaDiagramEdgeConnectionPreview extends RuleProvider {

  override init() {
    this.addRule(['connection.updateWaypoints', 'connection.reconnect'], (ctx: { connection: Connection }) =>
      createEdgePreview(ctx.connection),
    );
  }
}
