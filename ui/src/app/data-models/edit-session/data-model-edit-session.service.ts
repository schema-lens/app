import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { MatDialog } from '@angular/material/dialog';
import { NavigationEnd, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, concatMap, defer, EMPTY, filter, fromEvent, map, Observable, of, ReplaySubject, Subject, take, tap, timeout } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { DialogService } from '../../core/dialog.service';
import { randomUuid } from '../../core/uuid.fn';
import { DataModelEditLockHttpClientService } from './data-model-edit-lock-http-client.service';
import { DataModelEditLocation, DataModelEditLockStatus, parseDataModelPage } from './data-model-edit-session.model';
import { InactivityTimer } from './inactivity-timer';
import { DataModelInactivityDialogComponent } from './data-model-inactivity-dialog.component';

export const EDIT_SESSION_HEADER = 'X-Edit-Session';

const PREVIOUS_SESSION_KEY = 'previousEditSession';
const RETRY_INTERVAL_BEFORE_SETTINGS_ARE_KNOWN = 30_000;

type EndReason = 'TAKEN_OVER' | 'NO_ACCESS' | 'INACTIVE' | 'INACTIVE_NOT_SAVED';

/** Holds the edit lock of the data model that is currently opened in this window. */
@Injectable({ providedIn: 'root' })
export class DataModelEditSessionService {
  readonly sessionId = randomUuid();

  private client = inject(DataModelEditLockHttpClientService);
  private authService = inject(AuthService);
  private dialogService = inject(DialogService);
  private matDialog = inject(MatDialog);
  private router = inject(Router);

  private _modelId = signal<number | null>(null);
  private _location = signal<DataModelEditLocation>({ type: 'PROPERTIES', id: null });
  private _status = signal<DataModelEditLockStatus | null>(null);
  private _connectionLost = signal<boolean>(false);
  private _ended$ = new Subject<void>();

  readonly location = this._location.asReadonly();
  readonly status = this._status.asReadonly();
  readonly connectionLost = this._connectionLost.asReadonly();
  readonly canEdit = computed(() => this._status()?.held ?? false);
  /** Emits when the opened data model can no longer be edited and its unsaved changes should be dropped. */
  readonly ended$ = this._ended$.asObservable();

  /** Saves changes that would be lost when the session ends due to inactivity. */
  saveBeforeEnd: (() => Observable<unknown>) | null = null;

  // requests are sent one at a time, otherwise a late release could drop a lock acquired after it
  private requests$ = new Subject<Observable<unknown>>();
  private refreshTimer?: ReturnType<typeof setTimeout>;
  private previousSessionId = this.takePreviousSessionId();

  constructor() {
    const destroyRef = inject(DestroyRef);

    this.requests$.pipe(concatMap(request$ => request$), takeUntilDestroyed()).subscribe();
    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(event => this.onNavigated(event.urlAfterRedirects));

    fromEvent(window, 'pagehide').pipe(takeUntilDestroyed()).subscribe(() => this.onPageHide());
    fromEvent<PageTransitionEvent>(window, 'pageshow').pipe(takeUntilDestroyed()).subscribe(event => {
      if (event.persisted && this._modelId() !== null) {
        window.location.reload(); // the lock was released when the page was hidden
      }
    });
    fromEvent(window, 'online').pipe(takeUntilDestroyed()).subscribe(() => this.refresh());
    destroyRef.onDestroy(() => clearTimeout(this.refreshTimer));

    this.watchInactivity();
  }

  /**
   * Attempts to get the lock unless this window already has it.
   * Emits whether the data model has to be loaded again, because somebody else could have changed it.
   */
  open(modelId: number): Observable<boolean> {
    return defer(() => {
      if (this._modelId() === modelId && this.canEdit()) {
        return of(false);
      }

      if (this._modelId() !== modelId) {
        this.close();
        this._modelId.set(modelId);
      }

      clearTimeout(this.refreshTimer);
      this._location.set(parseDataModelPage(this.router.url)?.location ?? { type: 'PROPERTIES', id: null });

      const previousSessionId = this.previousSessionId;
      this.previousSessionId = null;

      return this.enqueue(this.handle(modelId, () => this.client.acquire(modelId, this._location(), previousSessionId))).pipe(
        map(() => true),
        catchError(() => of(true)),
      );
    });
  }

  close(): void {
    const modelId = this._modelId();

    if (modelId === null) {
      return;
    }

    clearTimeout(this.refreshTimer);
    this._modelId.set(null);
    this._status.set(null);
    this._connectionLost.set(false);
    this.enqueue(this.withTimeout(this.client.release(modelId)));
  }

  /** Checks with the server whether this window still has the lock. */
  refresh(): void {
    const modelId = this._modelId();

    if (modelId === null) {
      return;
    }

    clearTimeout(this.refreshTimer);
    this.enqueue(this.handle(modelId, () => this.withTimeout(
      this.canEdit() ? this.client.renew(modelId, this._location()) : this.client.getStatus(modelId),
    )));
  }

  private handle(modelId: number, request: () => Observable<DataModelEditLockStatus>): Observable<DataModelEditLockStatus> {
    return defer(() => this._modelId() === modelId ? request() : EMPTY).pipe(
      tap({
        next: status => this.onStatus(modelId, status),
        error: error => this.onError(modelId, error),
      }),
    );
  }

  private enqueue<T>(request$: Observable<T>): Observable<T> {
    const result$ = new ReplaySubject<T>(1);
    this.requests$.next(request$.pipe(
      tap({
        next: value => result$.next(value),
        error: error => result$.error(error),
        complete: () => result$.complete(),
      }),
      catchError(() => EMPTY),
    ));
    return result$;
  }

  private withTimeout<T>(request$: Observable<T>): Observable<T> {
    return request$.pipe(timeout(this.refreshInterval()));
  }

  private refreshInterval(): number {
    const settings = this._status()?.settings;

    if (!settings) {
      return RETRY_INTERVAL_BEFORE_SETTINGS_ARE_KNOWN;
    }

    return this.canEdit() ? settings.refreshIntervalMs : settings.viewerRefreshIntervalMs;
  }

  private scheduleRefresh(): void {
    clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(() => this.refresh(), this.refreshInterval());
  }

  private onStatus(modelId: number, status: DataModelEditLockStatus): void {
    if (this._modelId() !== modelId) {
      return;
    }

    const couldEdit = this.canEdit();
    this._status.set(status);
    this._connectionLost.set(false);
    this.scheduleRefresh();

    if (couldEdit && !status.held) {
      this.notifyEnded(status.role === 'VIEWER' ? 'NO_ACCESS' : 'TAKEN_OVER');
    }
  }

  private onError(modelId: number, error: unknown): void {
    if (this._modelId() !== modelId) {
      return;
    }

    if (error instanceof HttpErrorResponse && (error.status === 403 || error.status === 404)) {
      const couldEdit = this.canEdit();
      clearTimeout(this.refreshTimer);
      this._status.set(null);

      if (couldEdit) {
        this.notifyEnded('NO_ACCESS');
      } else {
        this._ended$.next();
      }
      return;
    }

    this._connectionLost.set(true);
    this.scheduleRefresh();
  }

  private notifyEnded(reason: EndReason): void {
    this.matDialog.closeAll();
    this._ended$.next();
    this.dialogService.openWarningDialog('DATA_MODEL.EDIT_SESSION.ENDED.TITLE', `DATA_MODEL.EDIT_SESSION.ENDED.${reason}`);
  }

  private onNavigated(url: string): void {
    const page = parseDataModelPage(url);

    if (page?.modelId !== this._modelId()) {
      this.close();
      return;
    }

    if (page && (page.location.type !== this._location().type || page.location.id !== this._location().id)) {
      this._location.set(page.location);
      if (this.canEdit()) {
        this.refresh();
      }
    }
  }

  private watchInactivity(): void {
    const settings = computed(() => this._status()?.settings, {
      equal: (a, b) => a?.inactivityTimeoutMs === b?.inactivityTimeoutMs && a?.inactivityWarningMs === b?.inactivityWarningMs,
    });

    effect(onCleanup => {
      const current = settings();

      if (!this.canEdit() || !current) {
        return;
      }

      const timer = new InactivityTimer(window, {
        timeoutMs: current.inactivityTimeoutMs,
        warningMs: current.inactivityWarningMs,
        onWarning: expiresAt => this.matDialog
          .open(DataModelInactivityDialogComponent, { data: { expiresAt }, disableClose: true, role: 'alertdialog' })
          .afterClosed()
          .subscribe(keepEditing => {
            if (keepEditing) {
              timer.keepAlive();
            }
          }),
        onExpired: () => this.endDueToInactivity(),
      });

      untracked(() => timer.start());
      onCleanup(() => timer.stop());
    });
  }

  private endDueToInactivity(): void {
    const modelId = this._modelId();

    if (modelId === null) {
      return;
    }

    this.withTimeout(this.saveBeforeEnd?.() ?? of(null)).pipe(
      map(() => 'INACTIVE' as const),
      take(1),
      catchError(() => of('INACTIVE_NOT_SAVED' as const)),
    ).subscribe(reason => {
      if (this._modelId() !== modelId || !this.canEdit()) {
        return;
      }

      this.enqueue(this.withTimeout(this.client.release(modelId)));
      this._status.update(status => status && { ...status, held: false, editor: null });
      this.scheduleRefresh();
      this.notifyEnded(reason);
    });
  }

  private onPageHide(): void {
    const modelId = this._modelId();

    if (modelId === null) {
      return;
    }

    // stored only now, so that a duplicated tab does not take over the lock from the original one
    window.sessionStorage.setItem(PREVIOUS_SESSION_KEY, this.sessionId);

    // regular requests are cancelled when the page is closed
    this.authService.getJwtToken().pipe(take(1)).subscribe(jwt => {
      fetch(`/api/model/${modelId}/lock`, {
        method: 'DELETE',
        keepalive: true,
        headers: { Authorization: `Bearer ${jwt}`, [EDIT_SESSION_HEADER]: this.sessionId },
      }).catch(() => undefined); // the lock expires on its own
    });
  }

  private takePreviousSessionId(): string | null {
    const previousSessionId = window.sessionStorage.getItem(PREVIOUS_SESSION_KEY);
    window.sessionStorage.removeItem(PREVIOUS_SESSION_KEY);
    return previousSessionId;
  }
}
