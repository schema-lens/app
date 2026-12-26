import { CanMatchFn } from '@angular/router';
import { inject } from '@angular/core';
import { combineLatest, map, take } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { SystemSettingsService } from '../settings/system-settings.service';

export const landingPageGuard: CanMatchFn = () => combineLatest([
  inject(AuthService).isAuthenticated$,
  inject(SystemSettingsService).landingPageEnabled$,
]).pipe(
  take(1),
  map(([authenticated, enabled]) => !authenticated && enabled),
);
