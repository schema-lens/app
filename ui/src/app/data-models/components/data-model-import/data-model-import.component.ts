import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, signal, viewChild } from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { catchError, EMPTY, finalize, map, Observable, of, switchMap, takeUntil, tap, timer } from 'rxjs';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatError, MatFormField, MatInput, MatLabel, MatPrefix, MatSuffix } from '@angular/material/input';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { LayoutHeaderAndContentComponent } from '../../../core/layouts/layout-header-and-content.component';
import { ContentCardComponent } from '../../../shared/components/content-card/content-card.component';
import { noStartEndWhitespaceValidator } from '../../../core/validators/no-start-end-whitespace.validator';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { SectionComponent } from '../../../shared/components/section/section.component';
import { ProgressSpinnerComponent } from '../../../shared/components/progress-spinner/progress-spinner.component';
import { AlertComponent } from '../../../shared/components/alert/alert.component';
import { FormatGenericValidationErrorsPipe } from '../../../shared/pipes/format-generic-validation-errors.pipe';
import { TableSelectionListComponent } from '../../../tables/components/table-selection-list/table-selection-list.component';
import { TableService } from '../../../tables/services/table.service';
import { ProjectService } from '../../../projects/services/project.service';
import {
  ProjectConnectionErrorAlertComponent,
} from '../../../projects/components/project-connection-error-alert/project-connection-error-alert.component';
import { DataModelStore } from '../../data-model.store';
import { DataModelImportService } from '../../services/data-model-import.service';
import { DataModelImportDiagramService } from '../../services/data-model-import-diagram.service';
import { DataModelDialogService } from '../../services/data-model-dialog.service';
import { DataModelerDiagramMapper } from '../../modeler/data-modeler-diagram.mapper';
import { DataModelImportTypeMappingComponent } from '../data-model-import-type-mapping/data-model-import-type-mapping.component';
import { dataModelDiagramNameValidators } from '../../validators/data-model-name.validators';
import { DataModelDiagram } from '../../models/data-model-diagram.model';
import {
  DataModelImportPreview,
  DataModelImportResult,
  DataModelImportTypeDecision,
  DataModelImportTypeDecisionDraft,
  DataModelImportWarning,
} from '../../models/data-model-import.model';

@Component({
  selector: 'app-data-model-import',
  templateUrl: './data-model-import.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ContentCardComponent,
    LayoutHeaderAndContentComponent,
    TranslatePipe,
    ProgressSpinnerComponent,
    SectionComponent,
    AlertComponent,
    ProjectConnectionErrorAlertComponent,
    TableSelectionListComponent,
    DataModelImportTypeMappingComponent,
    ReactiveFormsModule,
    FormsModule,
    MatFormField,
    MatPrefix,
    MatSuffix,
    MatLabel,
    MatInput,
    MatError,
    MatSelect,
    MatOption,
    MatCheckbox,
    MatButton,
    MatIconButton,
    MatIcon,
    MatTooltip,
    FormatGenericValidationErrorsPipe,
  ],
  providers: [DataModelerDiagramMapper, DataModelImportDiagramService],
})
export class DataModelImportComponent {
  private store = inject(DataModelStore);
  private projectService = inject(ProjectService);
  private tableService = inject(TableService);
  private importService = inject(DataModelImportService);
  private importDiagramService = inject(DataModelImportDiagramService);
  private dialogService = inject(DataModelDialogService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  private typeMapping = viewChild(DataModelImportTypeMappingComponent);

  importing = signal<boolean>(false);
  relatedLoading = signal<boolean>(false);
  error = signal<unknown>(null);
  preview = signal<DataModelImportPreview | null>(null);
  previewLoading = signal<boolean>(false);
  previewError = signal<unknown>(null);
  decisions = signal<DataModelImportTypeDecision[] | null>(null);
  typeDrafts = signal<Map<string, DataModelImportTypeDecisionDraft>>(new Map());

  projects = this.projectService.projects;
  projectControl = new FormControl<string | null>(null, Validators.required);
  modelNameControl = new FormControl<string>('', {
    nonNullable: true,
    validators: [Validators.required, noStartEndWhitespaceValidator, Validators.maxLength(64)],
  });
  tablesControl = new FormControl<string[]>([], { nonNullable: true, validators: Validators.required });
  selectedTableNames = toSignal(this.tablesControl.valueChanges, { initialValue: [] });
  tableSearchControl = new FormControl<string>('', { nonNullable: true });
  tableSearch = toSignal(this.tableSearchControl.valueChanges.pipe(map(value => value.trim())), { initialValue: '' });
  createDiagramControl = new FormControl<boolean>(true, { nonNullable: true });
  diagramNameControl = new FormControl<string>('', { nonNullable: true, validators: dataModelDiagramNameValidators() });

  private projectId = toSignal(this.projectControl.valueChanges, { initialValue: null });

  tableNamesResource = rxResource({
    params: () => {
      const projectId = this.projectId();
      return projectId ? { projectId } : undefined;
    },
    stream: ({ params }) => this.tableService.getTableNames(params.projectId),
  });

  availableTableNames = computed(() => this.tableNamesResource.hasValue() ? this.tableNamesResource.value() : []);

  filteredTableNames = computed(() => {
    const search = this.tableSearch().toUpperCase();
    return this.availableTableNames().filter(name => name.toUpperCase().includes(search));
  });

  visibleSelectedTableNames = computed(() => {
    const visible = new Set(this.filteredTableNames());
    return this.selectedTableNames().filter(name => visible.has(name));
  });

  limitReached = computed(() => {
    const error = this.error();
    return error instanceof HttpErrorResponse && error.status === 409 && !error.error;
  });

  importedTables = computed(() => this.preview()?.tables ?? []);

  warnings = computed<DataModelImportWarning[]>(() => [
    ...(this.preview()?.warnings ?? []),
    ...this.typeWarnings(),
  ]);

  physicalTypes = computed(() => this.preview()?.physicalTypes ?? []);

  canImport = computed(() =>
    !this.importing() && !this.previewLoading() && this.preview() !== null && this.importedTables().length > 0);

  reusedTypeCount = computed(() => (this.decisions() ?? []).filter(decision => decision.action === 'EXISTING').length);

  createdTypeCount = computed(() => new Set(
    (this.decisions() ?? [])
      .filter(decision => decision.action !== 'EXISTING')
      .map(decision => `${decision.action}|${decision.newTypeName?.toUpperCase()}`),
  ).size);

  constructor() {
    effect(() => {
      this.availableTableNames();
      this.tablesControl.setValue([]);
      this.tableSearchControl.setValue('');
    });

    this.projectControl.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(projectId => {
        this.typeDrafts.set(new Map());
        const name = this.defaultName(projectId);

        if (!name) {
          return;
        }

        if (this.modelNameControl.pristine) {
          this.modelNameControl.setValue(name);
        }

        if (this.diagramNameControl.pristine) {
          this.diagramNameControl.setValue(name);
        }
      });

    this.tablesControl.valueChanges
      .pipe(
        tap(() => this.previewLoading.set(true)),
        // the wait is inside, so that a preview of the previous selection is cancelled right away
        switchMap(tableNames => timer(400).pipe(switchMap(() => this.loadPreview(tableNames)))),
        takeUntilDestroyed(),
      )
      .subscribe(preview => {
        this.preview.set(preview);
        this.previewLoading.set(false);

        if (preview === null || preview.physicalTypes.length === 0) {
          this.decisions.set(preview === null ? null : []);
        }
      });
  }

  selectAllTables(): void {
    this.setSelectedTables([...this.tablesControl.value, ...this.filteredTableNames()]);
  }

  onVisibleSelectionChange(visibleSelection: string[]): void {
    const visible = new Set(this.filteredTableNames());
    const hiddenSelection = this.tablesControl.value.filter(name => !visible.has(name));
    this.setSelectedTables([...hiddenSelection, ...visibleSelection]);
  }

  onTypeDraftsChange(drafts: DataModelImportTypeDecisionDraft[]): void {
    this.typeDrafts.update(current => new Map([...current, ...drafts.map(draft => [draft.physicalType, draft] as const)]));
  }

  selectRelatedTables(): void {
    const projectId = this.projectControl.value;
    const selected = this.tablesControl.value;

    if (!projectId || selected.length === 0) {
      return;
    }

    this.relatedLoading.set(true);
    this.error.set(null);

    this.importService.getRelatedTables(projectId, selected)
      .pipe(
        catchError(err => {
          this.error.set(err);
          return of([]);
        }),
        takeUntil(this.projectControl.valueChanges),
        finalize(() => this.relatedLoading.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(tables => {
        const related = tables.map(table => table.tableName).filter(name => !selected.includes(name));
        this.setSelectedTables([...this.tablesControl.value, ...related]);
      });
  }

  importTables(): void {
    const projectId = this.projectControl.value;
    const createDiagram = this.createDiagramControl.value;
    const typesValid = this.typeMapping()?.validate() ?? true;
    const decisions = this.physicalTypes().length === 0 ? [] : this.decisions();

    if (this.modelNameControl.invalid || (createDiagram && this.diagramNameControl.invalid)) {
      this.modelNameControl.markAsTouched();
      this.diagramNameControl.markAsTouched();
      return;
    }

    if (!projectId || !this.canImport() || !typesValid || decisions === null) {
      return;
    }

    const request = {
      name: this.modelNameControl.value.trim(),
      tableNames: this.importedTables().map(table => table.tableName),
      typeDecisions: decisions,
    };

    this.importing.set(true);
    this.error.set(null);

    this.importService.importModel(projectId, request)
      .pipe(
        switchMap(result => this.store.loadModel(result.modelId).pipe(
          switchMap(() => createDiagram ? this.createDiagram(result) : of(null)),
          catchError(() => of(null)),
          switchMap(diagram => this.navigateAfterImport(result.modelId, diagram)),
        )),
        catchError(err => {
          this.error.set(err);
          return EMPTY;
        }),
        finalize(() => this.importing.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  warningParams(warning: DataModelImportWarning): Record<string, string> {
    return {
      table: warning.tableName ?? '',
      subject: warning.subject ?? '',
      detail: warning.detail ?? '',
    };
  }

  private createDiagram(result: DataModelImportResult): Observable<DataModelDiagram | null> {
    return this.importDiagramService.createDiagram(this.diagramNameControl.value, result.createdNodeIds).pipe(
      catchError(() => {
        this.dialogService.openImportDiagramErrorDialog();
        return of(null);
      }),
    );
  }

  private async navigateAfterImport(dataModelId: number, diagram: DataModelDiagram | null): Promise<void> {
    if (diagram?.id) {
      await this.router.navigate(['/modeler', dataModelId, 'oracle', diagram.id]);
    } else {
      await this.router.navigate(['/model', dataModelId, 'oracle', 'properties']);
    }
  }

  private typeWarnings(): DataModelImportWarning[] {
    const physicalTypes = this.preview()?.physicalTypes ?? [];
    const dataTypes = this.preview()?.dataTypes ?? [];

    return (this.decisions() ?? []).flatMap(decision => {
      const physicalType = physicalTypes.find(type => type.physicalType === decision.physicalType);

      if (decision.action !== 'EXISTING' || decision.typeId === null || physicalType?.matchingTypeIds.includes(decision.typeId)) {
        return [];
      }

      const dataType = dataTypes.find(type => type.typeId === decision.typeId);

      return [{
        code: 'TYPE_PHYSICAL_CHANGED',
        tableName: null,
        subject: decision.physicalType,
        detail: dataType?.name ?? null,
      } satisfies DataModelImportWarning];
    });
  }

  private setSelectedTables(tableNames: string[]): void {
    const selected = new Set(tableNames);
    this.tablesControl.setValue(this.availableTableNames().filter(name => selected.has(name)));
  }

  private loadPreview(tableNames: string[]): Observable<DataModelImportPreview | null> {
    const projectId = this.projectControl.value;
    this.previewError.set(null);

    if (!projectId || tableNames.length === 0) {
      return of(null);
    }

    return this.importService.previewImport(projectId, tableNames).pipe(
      catchError(err => {
        this.previewError.set(err);
        return of(null);
      }),
    );
  }

  private defaultName(projectId: string | null): string {
    const projectName = this.projects().find(project => project.id === projectId)?.name ?? '';
    return projectName.trim().slice(0, 64);
  }
}
