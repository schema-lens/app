import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MatDialog } from '@angular/material/dialog';
import { NavigationEnd, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { DialogService } from '../../core/dialog.service';
import { DataModelEditLockStatus } from './data-model-edit-session.model';
import { DataModelEditSessionService } from './data-model-edit-session.service';
import { dataModelEditSessionInterceptor } from './data-model-edit-session.interceptor';

describe('DataModelEditSessionService', () => {
  const settings = {
    refreshIntervalMs: 30_000, viewerRefreshIntervalMs: 20_000, inactivityTimeoutMs: 600_000, inactivityWarningMs: 60_000,
  };
  const anna = { username: 'anna', isCurrentUser: false, location: { type: 'DIAGRAM', id: 5 }, locationName: 'Sales' } as const;
  const editing: DataModelEditLockStatus = { held: true, role: 'EDITOR', editor: { ...anna, isCurrentUser: true }, settings };
  const viewing: DataModelEditLockStatus = { held: false, role: 'EDITOR', editor: anna, settings };

  const router = { url: '/modeler/3/logical/5', events: new Subject<unknown>() };
  const dialogs = { openWarningDialog: jest.fn() };
  const warningClosed$ = new Subject<boolean>();
  const matDialog = { closeAll: jest.fn(), open: jest.fn(() => ({ afterClosed: () => warningClosed$ })) };
  let session: DataModelEditSessionService;
  let http: HttpTestingController;
  let ended: jest.Mock;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    window.sessionStorage.clear();
    router.url = '/modeler/3/logical/5';
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([dataModelEditSessionInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: router },
        { provide: DialogService, useValue: dialogs },
        { provide: MatDialog, useValue: matDialog },
        { provide: AuthService, useValue: { getJwtToken: () => of('jwt') } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    jest.useRealTimers();
  });

  const create = () => {
    session = TestBed.inject(DataModelEditSessionService);
    ended = jest.fn();
    session.ended$.subscribe(ended);
  };
  const lock = (method: string) => http.expectOne({ method, url: '/model/3/lock' });
  const open = (status: DataModelEditLockStatus) => {
    const reload = jest.fn();
    session.open(3).subscribe(reload);
    lock('POST').flush(status);
    TestBed.tick();
    return reload;
  };
  const navigate = (url: string) => {
    router.url = url;
    router.events.next(new NavigationEnd(1, url, url));
  };

  it('should acquire the lock for the opened page and refresh it', () => {
    create();
    session.open(3).subscribe();
    const request = lock('POST');
    expect(request.request.body).toEqual({ location: { type: 'DIAGRAM', id: 5 }, previousSessionId: null });
    expect(request.request.headers.get('X-Edit-Session')).toEqual(session.sessionId);
    request.flush(editing);
    expect(session.canEdit()).toBe(true);

    jest.advanceTimersByTime(30_000);
    lock('PUT').flush(editing);
    jest.advanceTimersByTime(30_000);
    lock('PUT').flush(editing);
    expect(ended).not.toHaveBeenCalled();
  });

  it('should reload the model only when it could have been changed by somebody else', () => {
    create();
    expect(open(editing)).toHaveBeenCalledWith(true);

    const reload = jest.fn();
    session.open(3).subscribe(reload);
    expect(reload).toHaveBeenCalledWith(false);
  });

  it('should only check the status while viewing and never take over a freed lock on its own', () => {
    create();
    open(viewing);
    expect(session.canEdit()).toBe(false);

    jest.advanceTimersByTime(20_000);
    lock('GET').flush({ ...viewing, editor: null });
    expect(session.canEdit()).toBe(false);
    expect(ended).not.toHaveBeenCalled();
  });

  it('should keep the lock between pages of the model and release it when leaving', () => {
    create();
    open(editing);

    navigate('/model/3/logical/entity/8');
    const renew = lock('PUT');
    expect(renew.request.body).toEqual({ location: { type: 'NODE', id: 8 } });
    renew.flush(editing);

    navigate('/project');
    lock('DELETE').flush(null);
    expect(session.canEdit()).toBe(false);
    jest.advanceTimersByTime(120_000);
  });

  it('should not acquire the lock again before it is released', () => {
    create();
    open(editing);
    navigate('/model');
    session.open(3).subscribe();
    http.expectNone({ method: 'POST', url: '/model/3/lock' });
    lock('DELETE').flush(null);
    lock('POST').flush(editing);
    expect(session.canEdit()).toBe(true);
  });

  it('should continue after a short loss of connection', () => {
    create();
    open(editing);
    jest.advanceTimersByTime(30_000);
    lock('PUT').error(new ProgressEvent('error'));
    expect(session.connectionLost()).toBe(true);
    expect(session.canEdit()).toBe(true);

    window.dispatchEvent(new Event('online'));
    lock('PUT').flush(editing);
    expect(session.connectionLost()).toBe(false);
    expect(ended).not.toHaveBeenCalled();
  });

  it('should give up a request that gets no answer', () => {
    create();
    open(editing);
    jest.advanceTimersByTime(30_000);
    const hanging = lock('PUT');
    jest.advanceTimersByTime(30_000);
    expect(hanging.cancelled).toBe(true);
    expect(session.connectionLost()).toBe(true);
    jest.advanceTimersByTime(30_000);
    lock('PUT').flush(editing);
  });

  it('should become a viewer when somebody else took over the lock', () => {
    create();
    open(editing);
    jest.advanceTimersByTime(30_000);
    lock('PUT').flush(viewing);
    expect(session.canEdit()).toBe(false);
    expect(matDialog.closeAll).toHaveBeenCalled();
    expect(ended).toHaveBeenCalledTimes(1);
    expect(dialogs.openWarningDialog).toHaveBeenCalledWith(expect.anything(), 'DATA_MODEL.EDIT_SESSION.ENDED.TAKEN_OVER');
  });

  it('should become a viewer when the project role changed', () => {
    create();
    open(editing);
    jest.advanceTimersByTime(30_000);
    lock('PUT').flush({ ...viewing, role: 'VIEWER', editor: null });
    expect(dialogs.openWarningDialog).toHaveBeenCalledWith(expect.anything(), 'DATA_MODEL.EDIT_SESSION.ENDED.NO_ACCESS');
  });

  it('should stop when the model is no longer accessible', () => {
    create();
    open(editing);
    jest.advanceTimersByTime(30_000);
    lock('PUT').flush(null, { status: 404, statusText: 'Not Found' });
    expect(session.canEdit()).toBe(false);
    expect(ended).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(300_000);
  });

  it('should check the lock at once when a change is refused', () => {
    create();
    open(editing);
    const error = jest.fn();
    TestBed.inject(HttpClient).put('/model/3', {}).subscribe({ error });
    http.expectOne('/model/3').flush(null, { status: 423, statusText: 'Locked' });
    expect((error.mock.calls[0][0] as HttpErrorResponse).status).toEqual(423);
    lock('PUT').flush(viewing);
    expect(session.canEdit()).toBe(false);
  });

  describe('inactivity', () => {
    const answerRefreshes = (ms: number) => {
      for (let elapsed = 0; elapsed < ms; elapsed += 30_000) {
        jest.advanceTimersByTime(30_000);
        http.match({ method: 'PUT', url: '/model/3/lock' }).forEach(request => request.flush(editing));
      }
    };

    it('should save the layout and release the lock', () => {
      create();
      session.saveBeforeEnd = jest.fn(() => of(null));
      open(editing);
      answerRefreshes(600_000);
      expect(matDialog.open).toHaveBeenCalledTimes(1);
      expect(session.canEdit()).toBe(true);

      answerRefreshes(60_000);
      expect(session.saveBeforeEnd).toHaveBeenCalledTimes(1);
      lock('DELETE').flush(null);
      expect(session.canEdit()).toBe(false);
      expect(ended).toHaveBeenCalledTimes(1);
      expect(dialogs.openWarningDialog).toHaveBeenCalledWith(expect.anything(), 'DATA_MODEL.EDIT_SESSION.ENDED.INACTIVE');
    });

    it('should tell when the layout could not be saved', () => {
      create();
      session.saveBeforeEnd = () => throwError(() => new Error());
      open(editing);
      answerRefreshes(660_000);
      lock('DELETE').flush(null);
      expect(dialogs.openWarningDialog).toHaveBeenCalledWith(expect.anything(), 'DATA_MODEL.EDIT_SESSION.ENDED.INACTIVE_NOT_SAVED');
    });

    it('should continue when the user keeps editing', () => {
      create();
      open(editing);
      answerRefreshes(630_000);
      warningClosed$.next(true);
      answerRefreshes(570_000);
      expect(session.canEdit()).toBe(true);
    });
  });

  describe('closed window', () => {
    let fetchMock: jest.Mock;

    beforeEach(() => {
      fetchMock = jest.fn(() => Promise.resolve());
      Object.assign(window, { fetch: fetchMock });
    });

    it('should release the lock and let the reloaded page take it over', () => {
      create();
      open(editing);
      window.dispatchEvent(new Event('pagehide'));
      expect(fetchMock).toHaveBeenCalledWith('/api/model/3/lock', {
        method: 'DELETE', keepalive: true, headers: { Authorization: 'Bearer jwt', 'X-Edit-Session': session.sessionId },
      });
      expect(window.sessionStorage.getItem('previousEditSession')).toEqual(session.sessionId);
    });

    it('should present the session of the page before the reload once', () => {
      window.sessionStorage.setItem('previousEditSession', 'previous');
      create();
      expect(window.sessionStorage.getItem('previousEditSession')).toBeNull();
      session.open(3).subscribe();
      const request = lock('POST');
      expect(request.request.body.previousSessionId).toEqual('previous');
      request.flush(editing);
    });
  });
});
