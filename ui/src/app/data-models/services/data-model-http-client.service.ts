import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { DataModel, DataModelInput } from '../models/data-model.model';

@Injectable({
  providedIn: 'root',
})
export class DataModelHttpClientService {
  private httpClient = inject(HttpClient);

  getDataModels(): Observable<DataModel[]> {
    return this.httpClient.get<DataModel[]>('/model');
  }

  createDataModel(dataModel: DataModelInput): Observable<DataModel> {
    return this.httpClient.post<DataModel>('/model', dataModel);
  }

  updateDataModel(updatedModel: DataModel): Observable<DataModel> {
    return this.httpClient.put<DataModel>(`/model/${updatedModel.id}`, {
      name: updatedModel.name,
      enabledContexts: updatedModel.enabledContexts,
      constraintNamePatterns: updatedModel.constraintNamePatterns,
    });
  }

  deleteDataModel(dataModelId: number): Observable<unknown> {
    return this.httpClient.delete(`/model/${dataModelId}`);
  }
}
