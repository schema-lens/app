import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { Observable } from 'rxjs';
import { NO_AUTHORIZATION } from '../interceptors/jwt.interceptor';
import { PublicSystemSettings } from '../models/system-settings.model';

@Injectable({
  providedIn: 'root',
})
export class SystemSettingsHttpClientService {
  private httpClient = inject(HttpClient);

  getPublicSettings(): Observable<PublicSystemSettings> {
    const context = new HttpContext();
    context.set(NO_AUTHORIZATION, true);

    return this.httpClient.get<PublicSystemSettings>('/settings/public', { context });
  }
}
