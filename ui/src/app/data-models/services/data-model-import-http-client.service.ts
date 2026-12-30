import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  DataModelImportInput,
  DataModelImportPreview,
  DataModelImportResult,
  DataModelImportTable,
  DataModelImportTablesInput,
} from '../models/data-model-import.model';

@Injectable({
  providedIn: 'root',
})
export class DataModelImportHttpClientService {
  private httpClient = inject(HttpClient);

  getRelatedTables(projectId: string, input: DataModelImportTablesInput): Observable<DataModelImportTable[]> {
    return this.httpClient.post<DataModelImportTable[]>(`/model/import/${projectId}/related-tables`, input);
  }

  previewImport(projectId: string, input: DataModelImportTablesInput): Observable<DataModelImportPreview> {
    return this.httpClient.post<DataModelImportPreview>(`/model/import/${projectId}/preview`, input);
  }

  importModel(projectId: string, input: DataModelImportInput): Observable<DataModelImportResult> {
    return this.httpClient.post<DataModelImportResult>(`/model/import/${projectId}`, input);
  }
}
