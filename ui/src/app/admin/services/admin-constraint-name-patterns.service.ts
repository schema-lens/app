import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { DataModelConstraintNamePatterns } from '../../data-models/models/data-model-constraint-name-patterns.model';
import { AdminConstraintNamePatternsHttpClientService } from './admin-constraint-name-patterns-http-client.service';

@Injectable({ providedIn: 'root' })
export class AdminConstraintNamePatternsService {
  private httpClient = inject(AdminConstraintNamePatternsHttpClientService);

  getPatterns(): Observable<DataModelConstraintNamePatterns> {
    return this.httpClient.getPatterns();
  }

  updatePatterns(patterns: DataModelConstraintNamePatterns): Observable<DataModelConstraintNamePatterns> {
    return this.httpClient.updatePatterns(patterns);
  }
}
