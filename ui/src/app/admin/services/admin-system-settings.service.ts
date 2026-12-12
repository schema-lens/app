import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { AdminSystemSettings } from '../models/admin-system-settings.model';
import { AdminSystemSettingsHttpClientService } from './admin-system-settings-http-client.service';

@Injectable({ providedIn: 'root' })
export class AdminSystemSettingsService {
  private adminSystemSettingsHttpClient = inject(AdminSystemSettingsHttpClientService);

  getSettings(): Observable<AdminSystemSettings> {
    return this.adminSystemSettingsHttpClient.getSettings();
  }

  updateSettings(settings: AdminSystemSettings): Observable<AdminSystemSettings> {
    return this.adminSystemSettingsHttpClient.updateSettings(settings);
  }
}
