import { computed, inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map, Observable, ReplaySubject, tap } from 'rxjs';
import { PublicSystemSettings } from '../models/system-settings.model';
import { SystemSettingsHttpClientService } from './system-settings-http-client.service';

@Injectable({ providedIn: 'root' })
export class SystemSettingsService {
  private systemSettingsHttpClient = inject(SystemSettingsHttpClientService);
  private settingsSubject = new ReplaySubject<PublicSystemSettings>(1);

  readonly settings = toSignal(this.settingsSubject, {
    initialValue: {
      registrationEnabled: false,
      registrationCaptchaEnabled: false,
      landingPageEnabled: false,
      maxProjectsPerUser: null,
      maxModelsPerUser: null,
      hostValidation: 'NON_LOCAL_IP',
      ipVersion: 'BOTH'
    } as const,
  });

  readonly registrationEnabled = computed(() => this.settings().registrationEnabled);
  readonly registrationEnabled$ = this.settingsSubject.pipe(map(settings => settings.registrationEnabled));
  readonly landingPageEnabled$ = this.settingsSubject.pipe(map(settings => settings.landingPageEnabled));

  loadPublicSettings(): Observable<PublicSystemSettings> {
    return this.systemSettingsHttpClient.getPublicSettings().pipe(
      tap(settings => this.setSettings(settings)),
    );
  }

  setSettings(settings: PublicSystemSettings): void {
    this.settingsSubject.next(settings);
  }
}
