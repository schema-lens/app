export type DataModelRole = 'OWNER' | 'EDITOR' | 'VIEWER';
export type DataModelEditLocationType = 'DIAGRAM' | 'NODE' | 'EDGE' | 'DATA_TYPE' | 'PROPERTIES';

export interface DataModelEditLocation {
  type: DataModelEditLocationType;
  id: number | null;
}

export interface DataModelEditor {
  username: string;
  isCurrentUser: boolean;
  location: DataModelEditLocation;
  locationName: string | null;
}

export interface DataModelEditLockSettings {
  refreshIntervalMs: number;
  viewerRefreshIntervalMs: number;
  inactivityTimeoutMs: number;
  inactivityWarningMs: number;
}

export interface DataModelEditLockStatus {
  held: boolean;
  role: DataModelRole;
  editor: DataModelEditor | null;
  settings: DataModelEditLockSettings;
}

export interface DataModelPage {
  modelId: number;
  location: DataModelEditLocation;
}

const PAGE_REGEX = /^\/(model|modeler)\/(\d+)(?:\/[^/]+(?:\/([^/]+)(?:\/([^/]+))?)?)?$/;

const LOCATION_TYPES: Record<string, DataModelEditLocationType> = {
  domain: 'DATA_TYPE',
  'data-type': 'DATA_TYPE',
  entity: 'NODE',
  table: 'NODE',
  relationship: 'EDGE',
};

/** Returns null if no data model is opened at the given url. */
export function parseDataModelPage(url: string): DataModelPage | null {
  const match = PAGE_REGEX.exec(url.split(/[?#]/)[0]);

  if (!match) {
    return null;
  }

  const [, root, modelId, section, objectId] = match;

  if (root === 'modeler') {
    return { modelId: +modelId, location: { type: 'DIAGRAM', id: toId(section) } };
  }

  const type = LOCATION_TYPES[section];
  return { modelId: +modelId, location: type ? { type, id: toId(objectId) } : { type: 'PROPERTIES', id: null } };
}

function toId(value: string | undefined): number | null {
  return value && /^\d+$/.test(value) ? +value : null;
}
