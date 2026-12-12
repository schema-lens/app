import { inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Observable, ReplaySubject, tap } from 'rxjs';
import { PublicSystemSettings } from '../models/system-settings.model';
import { SystemSettingsHttpClientService } from './system-settings-http-client.service';

@Injectable({
  providedIn: 'root',
})
export class SystemSettingsService {
  private systemSettingsHttpClient = inject(SystemSettingsHttpClientService);

  private _registrationEnabled$ = new ReplaySubject<boolean>(1);

  readonly registrationEnabled = toSignal(this._registrationEnabled$, { initialValue: false });
  readonly registrationEnabled$ = this._registrationEnabled$.asObservable();

  loadPublicSettings(): Observable<PublicSystemSettings> {
    return this.systemSettingsHttpClient.getPublicSettings().pipe(
      tap(settings => this._registrationEnabled$.next(settings.registrationEnabled)),
    );
  }
}
