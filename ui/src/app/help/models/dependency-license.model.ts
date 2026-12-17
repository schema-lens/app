export interface DependencyLicense {
  name: string;
  version: string | null;
  licenses: License[];
  text: string | null;
}

export interface License {
  name: string;
  url: string | null;
}
