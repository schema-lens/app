import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { DataModelEditLocation, DataModelEditLockStatus } from './data-model-edit-session.model';

/** The session is identified by a header that is added by `dataModelEditSessionInterceptor`. */
@Injectable({ providedIn: 'root' })
export class DataModelEditLockHttpClientService {
  private httpClient = inject(HttpClient);

  getStatus(modelId: number): Observable<DataModelEditLockStatus> {
    return this.httpClient.get<DataModelEditLockStatus>(`/model/${modelId}/lock`);
  }

  acquire(modelId: number, location: DataModelEditLocation, previousSessionId: string | null): Observable<DataModelEditLockStatus> {
    return this.httpClient.post<DataModelEditLockStatus>(`/model/${modelId}/lock`, { location, previousSessionId });
  }

  renew(modelId: number, location: DataModelEditLocation): Observable<DataModelEditLockStatus> {
    return this.httpClient.put<DataModelEditLockStatus>(`/model/${modelId}/lock`, { location });
  }

  release(modelId: number): Observable<unknown> {
    return this.httpClient.delete(`/model/${modelId}/lock`);
  }
}
