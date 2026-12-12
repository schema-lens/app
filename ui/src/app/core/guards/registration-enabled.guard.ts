import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { map, take } from 'rxjs';
import { SystemSettingsService } from '../settings/system-settings.service';

export const registrationEnabledGuard: CanActivateFn = () => {
  const systemSettingsService = inject(SystemSettingsService);
  const router = inject(Router);

  return systemSettingsService.registrationEnabled$.pipe(
    take(1),
    map(enabled => (enabled ? true : router.createUrlTree(['/login']))),
  );
};
