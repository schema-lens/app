import { inject, Injectable } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { SystemSettingsService } from '../../core/settings/system-settings.service';
import { AdminSystemSettings } from '../models/admin-system-settings.model';
import { AdminSystemSettingsHttpClientService } from './admin-system-settings-http-client.service';

@Injectable({ providedIn: 'root' })
export class AdminSystemSettingsService {
  private systemSettings = inject(SystemSettingsService);
  private adminSystemSettingsHttpClient = inject(AdminSystemSettingsHttpClientService);

  getSettings(): Observable<AdminSystemSettings> {
    return this.adminSystemSettingsHttpClient.getSettings();
  }

  updateSettings(settings: AdminSystemSettings): Observable<AdminSystemSettings> {
    return this.adminSystemSettingsHttpClient.updateSettings(settings).pipe(
      tap(saved => this.systemSettings.setSettings(saved)),
    );
  }
}
