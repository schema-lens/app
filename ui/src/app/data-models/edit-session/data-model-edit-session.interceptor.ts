import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { throwError } from 'rxjs';
import { catchSpecificHttpStatusError } from '../../core/rxjs-pipes';
import { DataModelEditSessionService, EDIT_SESSION_HEADER } from './data-model-edit-session.service';

/** Has to run before the url is prefixed by `apiInterceptor`. */
export const dataModelEditSessionInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/model/')) {
    return next(req);
  }

  const session = inject(DataModelEditSessionService);

  return next(req.clone({ setHeaders: { [EDIT_SESSION_HEADER]: session.sessionId } })).pipe(
    catchSpecificHttpStatusError(423, error => {
      session.refresh();
      return throwError(() => error);
    }),
  );
};
