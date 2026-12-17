import { inject, Injectable } from '@angular/core';
import { HelpLicenseHttpClientService } from './help-license-http-client.service';
import { map, Observable } from 'rxjs';
import { DependencyLicense } from '../models/dependency-license.model';

import schemaLensLicenseText from '../../../../../LICENSE' with { loader: 'text' };
import materialSymbolsLicenseText from 'material-symbols/LICENSE' with { loader: 'text' };

// format of the 3rdpartylicenses.txt file written by the Angular application builder
const THIRD_PARTY_LICENSES_SEPARATOR = '-'.repeat(80) + '\n';
const THIRD_PARTY_LICENSES_PACKAGE_PREFIX = 'Package: ';
const THIRD_PARTY_LICENSES_LICENSE_PREFIX = 'License: ';

// keeps the indentation of the first line, which centres the title of the Apache License
const trimLicenseText = (text: string) => text.replace(/^(?:[ \t]*\r?\n)+/, '').trimEnd();

const MATERIAL_SYMBOLS_LICENSE: DependencyLicense = {
  name: 'material-symbols',
  version: null,
  licenses: [{ name: 'Apache-2.0', url: null }],
  text: 'Schema Lens modified Material Symbols Outlined by subsetting the icons and pinning the variation axes '
    + 'for the default and emphasis fonts.\n\n' + trimLicenseText(materialSymbolsLicenseText),
};

@Injectable({
  providedIn: 'root',
})
export class HelpLicenseService {
  private helpLicenseHttpClient = inject(HelpLicenseHttpClientService);

  getSchemaLensLicense(): DependencyLicense {
    return {
      name: 'Schema Lens',
      version: null,
      licenses: [{ name: 'Apache-2.0', url: null }],
      text: trimLicenseText(schemaLensLicenseText),
    };
  }

  getApiDependencyLicenses(): Observable<DependencyLicense[]> {
    return this.helpLicenseHttpClient.getApiDependencyLicenses();
  }

  getFormatterDependencyLicenses(): Observable<DependencyLicense[]> {
    return this.helpLicenseHttpClient.getFormatterDependencyLicenses();
  }

  getUiDependencyLicenses(): Observable<DependencyLicense[]> {
    return this.helpLicenseHttpClient.getUiThirdPartyLicenses().pipe(
      map(content => content === null ? [] : parseThirdPartyLicenses(content).map(
        dependency => dependency.name === MATERIAL_SYMBOLS_LICENSE.name ? MATERIAL_SYMBOLS_LICENSE : dependency
      )),
    );
  }
}

export function parseThirdPartyLicenses(content: string): DependencyLicense[] {
  return content.split(THIRD_PARTY_LICENSES_SEPARATOR)
    .filter(entry => entry.startsWith(THIRD_PARTY_LICENSES_PACKAGE_PREFIX))
    .map(entry => {
      const headerEnd = entry.indexOf('\n\n');
      const [packageLine, ...licenseLines] = entry.slice(0, headerEnd).split('\n');
      const licenseName = parseLicenseName(licenseLines.join('\n').slice(THIRD_PARTY_LICENSES_LICENSE_PREFIX.length));
      const text = entry.slice(headerEnd).trim();

      return {
        name: packageLine.slice(THIRD_PARTY_LICENSES_PACKAGE_PREFIX.length),
        version: null,
        licenses: licenseName ? [{ name: licenseName, url: null }] : [],
        text: text || null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

function parseLicenseName(license: string): string | null {
  try {
    const parsed: unknown = JSON.parse(license);
    if (typeof parsed === 'string') {
      return parsed;
    }
    if (typeof parsed === 'object' && parsed !== null && 'type' in parsed && typeof parsed.type === 'string') {
      return parsed.type;
    }
  } catch {
    // ignored
  }

  return null;
}
