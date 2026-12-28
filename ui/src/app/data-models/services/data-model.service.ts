import { inject, Injectable, signal } from '@angular/core';
import { defer, Observable, of, tap } from 'rxjs';
import { DataModel, DataModelProperties } from '../models/data-model.model';
import { DataModelHttpClientService } from './data-model-http-client.service';

@Injectable({
  providedIn: 'root',
})
export class DataModelService {
  private _dataModels = signal<DataModel[]>([]);
  private dataModelHttpClient = inject(DataModelHttpClientService);
  readonly dataModels = this._dataModels.asReadonly();

  loadDataModels(): Observable<DataModel[]> {
    return this.dataModelHttpClient.getDataModels().pipe(
      tap(dataModels => {
        this._dataModels.set(dataModels);
      }),
    );
  }

  getDataModel(dataModelId: number): Observable<DataModel> {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    return defer(() => of(this._dataModels().find(dataModel => dataModel.id === dataModelId)!));
  }

  createDataModel(dataModel: DataModelProperties): Observable<DataModel> {
    return this.dataModelHttpClient
      .createDataModel(dataModel)
      .pipe(tap(model => this._dataModels.update(models => [...models, model])));
  }

  updateDataModel(dataModel: DataModelProperties): Observable<DataModel> {
    return this.dataModelHttpClient.updateDataModel(dataModel).pipe(tap(model => this.updateExistingModels(model)));
  }

  deleteDataModel(dataModelId: number): Observable<unknown> {
    return this.dataModelHttpClient.deleteDataModel(dataModelId).pipe(tap(() => this.removeAvailableDataModel(dataModelId)));
  }

  private updateExistingModels(dataModel: DataModel): void {
    const modelIndex = this._dataModels().findIndex(model => model.id === dataModel.id);

    if (modelIndex === -1) {
      return;
    }

    this._dataModels.update(dataModels => {
      const dataModelsCopy = [...dataModels];
      dataModelsCopy[modelIndex] = dataModel;
      return dataModelsCopy;
    });
  }

  private removeAvailableDataModel(dataModelId: number): void {
    this._dataModels.update(dataModels => dataModels.filter(model => model.id !== dataModelId));
  }
}
