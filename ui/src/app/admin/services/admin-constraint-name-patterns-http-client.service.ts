import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { DataModelConstraintNamePatterns } from '../../data-models/models/data-model-constraint-name-patterns.model';

@Injectable({ providedIn: 'root' })
export class AdminConstraintNamePatternsHttpClientService {
  private httpClient = inject(HttpClient);

  getPatterns(): Observable<DataModelConstraintNamePatterns> {
    return this.httpClient.get<DataModelConstraintNamePatterns>('/admin/constraint-name-patterns');
  }

  updatePatterns(patterns: DataModelConstraintNamePatterns): Observable<DataModelConstraintNamePatterns> {
    return this.httpClient.put<DataModelConstraintNamePatterns>('/admin/constraint-name-patterns', patterns);
  }
}
