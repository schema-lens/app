import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchSpecificHttpStatusError } from '../../core/rxjs-pipes';
import { DependencyLicense } from '../models/dependency-license.model';

@Injectable({
  providedIn: 'root',
})
export class HelpLicenseHttpClientService {
  private httpClient = inject(HttpClient);

  getApiDependencyLicenses(): Observable<DependencyLicense[]> {
    return this.httpClient.get<DependencyLicense[]>('/help/license/api');
  }

  getFormatterDependencyLicenses(): Observable<DependencyLicense[]> {
    return this.httpClient.get<DependencyLicense[]>('/help/license/formatter');
  }

  getUiThirdPartyLicenses(): Observable<string | null> {
    return this.httpClient.get('3rdpartylicenses.txt', { responseType: 'text' }).pipe(
      catchSpecificHttpStatusError(404, () => of(null)),
    );
  }
}
