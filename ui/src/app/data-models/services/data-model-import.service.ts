import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, of, switchMap } from 'rxjs';
import { DataModelImportHttpClientService } from './data-model-import-http-client.service';
import { DataModelService } from './data-model.service';
import {
  DataModelImportInput,
  DataModelImportPhysicalType,
  DataModelImportPreview,
  DataModelImportResult,
  DataModelImportTable,
  DataModelImportTypeAction,
  DataModelImportTypeDecisionDraft,
} from '../models/data-model-import.model';

@Injectable({
  providedIn: 'root',
})
export class DataModelImportService {
  private importHttpClient = inject(DataModelImportHttpClientService);
  private dataModelService = inject(DataModelService);

  getRelatedTables(projectId: string, tableNames: string[]): Observable<DataModelImportTable[]> {
    return this.importHttpClient.getRelatedTables(projectId, { tableNames });
  }

  previewImport(projectId: string, tableNames: string[]): Observable<DataModelImportPreview> {
    return this.importHttpClient.previewImport(projectId, { tableNames });
  }

  importModel(projectId: string, input: DataModelImportInput): Observable<DataModelImportResult> {
    return this.importHttpClient.importModel(projectId, input).pipe(
      switchMap(result => this.dataModelService.loadDataModels().pipe(
        map(() => result),
        catchError(() => of(result)),
      )),
    );
  }

  suggestDecision(physicalType: DataModelImportPhysicalType): DataModelImportTypeDecisionDraft {
    const [matchingTypeId] = physicalType.matchingTypeIds;

    if (matchingTypeId !== undefined) {
      return { physicalType: physicalType.physicalType, action: 'EXISTING', typeId: matchingTypeId, newTypeName: null };
    }

    const action = this.suggestCreateAction(physicalType);

    return {
      physicalType: physicalType.physicalType,
      action,
      typeId: null,
      newTypeName: action ? this.defaultTypeName(physicalType, action) : null,
    };
  }

  isActionAvailable(physicalType: DataModelImportPhysicalType, action: DataModelImportTypeAction): boolean {
    switch (action) {
      case 'EXISTING': return true;
      case 'CREATE_EXACT': return physicalType.exactAvailable;
      case 'CREATE_PARAMETERIZED': return physicalType.familyTemplate !== null;
    }
  }

  defaultTypeName(physicalType: DataModelImportPhysicalType, action: DataModelImportTypeAction): string | null {
    switch (action) {
      case 'EXISTING': return null;
      case 'CREATE_EXACT': return physicalType.physicalType;
      case 'CREATE_PARAMETERIZED': return physicalType.familyTemplate?.replaceAll('$', '') ?? physicalType.physicalType;
    }
  }

  private suggestCreateAction(physicalType: DataModelImportPhysicalType): DataModelImportTypeAction | null {
    const preferred: DataModelImportTypeAction[] = ['CREATE_PARAMETERIZED', 'CREATE_EXACT'];
    return preferred.find(action => this.isActionAvailable(physicalType, action)) ?? null;
  }
}
