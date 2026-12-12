import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AdminSystemSettings } from '../models/admin-system-settings.model';

@Injectable({
  providedIn: 'root',
})
export class AdminSystemSettingsHttpClientService {
  private httpClient = inject(HttpClient);

  getSettings(): Observable<AdminSystemSettings> {
    return this.httpClient.get<AdminSystemSettings>('/admin/settings');
  }

  updateSettings(settings: AdminSystemSettings): Observable<AdminSystemSettings> {
    return this.httpClient.put<AdminSystemSettings>('/admin/settings', settings);
  }
}
