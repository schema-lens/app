import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatError, MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { MatInput } from '@angular/material/input';
import { FormatGenericValidationErrorsPipe } from '../../../shared/pipes/format-generic-validation-errors.pipe';
import { LayoutHeaderAndContentComponent } from '../../../core/layouts/layout-header-and-content.component';
import { DataModelDataType, DataModelDataTypeMapping } from '../../models/data-model-data-type.model';
import { Router } from '@angular/router';
import { AlertComponent } from '../../../shared/components/alert/alert.component';
import { DialogService } from '../../../core/dialog.service';
import { DataModelStore } from '../../data-model.store';
import { DataModelContextState } from '../../data-model-context.state';
import { filter, finalize, switchMap, tap, map, startWith } from 'rxjs';
import { SectionComponent } from '../../../shared/components/section/section.component';
import { SaveDeleteControlComponent } from '../../../shared/components/save-delete-control/save-delete-control.component';
import { MatAutocomplete, MatOption, MatAutocompleteTrigger, MatOptgroup } from '@angular/material/autocomplete';
import { createDataTypeMappingControls, dataTypeMappingFromForm } from './data-model-data-type-mapping.form';
import { DataModelPhysicalDataTypeService } from '../../services/data-model-physical-data-type.service';
import { StringListFieldComponent } from '../../../shared/components/string-list-field/string-list-field.component';
import {
  DataModelConstraintNamePatternFieldComponent,
} from '../data-model-constraint-name-pattern-field/data-model-constraint-name-pattern-field.component';
import {
  dataModelDataTypeNameValidators,
  dataModelDataTypeParameterValidators,
} from '../../validators/data-model-name.validators';

@Component({
  selector: 'app-data-model-data-type',
  templateUrl: './data-model-data-type.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatInput,
    TranslatePipe,
    FormatGenericValidationErrorsPipe,
    LayoutHeaderAndContentComponent,
    AlertComponent,
    MatFormField,
    MatHint,
    MatLabel,
    MatError,
    SectionComponent,
    SaveDeleteControlComponent,
    MatAutocomplete,
    MatOption,
    MatOptgroup,
    MatAutocompleteTrigger,
    StringListFieldComponent,
    DataModelConstraintNamePatternFieldComponent,
  ],
})
export class DataModelDataTypeComponent {
  dataTypeId = input.required<string>();
  updateLoading = signal<boolean>(false);
  deleteLoading = signal<boolean>(false);
  loading = computed<boolean>(() => this.updateLoading() || this.deleteLoading());
  error = signal<string | null>(null);

  private fb = inject(FormBuilder);
  private store = inject(DataModelStore);
  private dialogService = inject(DialogService);
  private destroyRef = inject(DestroyRef);
  private router = inject(Router);
  private physicalDataTypeService = inject(DataModelPhysicalDataTypeService);
  contextState = inject(DataModelContextState);

  propertiesForm = this.fb.nonNullable.group({
    name: this.fb.nonNullable.control('', []),
    parameters: this.fb.nonNullable.control<string[]>([], dataModelDataTypeParameterValidators()),
    ...createDataTypeMappingControls(),
  });

  currentMappings = computed(() => {
    const dbSystem = this.contextState.dbSystem();
    return dbSystem ? (this.dataType()?.mappings.find(mapping => mapping.dbSystem === dbSystem) ?? null) : null;
  });

  filteredPhysicalDataTypes = toSignal(
    this.propertiesForm.valueChanges.pipe(
      map(() => ({ dbSystem: this.contextState.dbSystem(), searchTerm: this.physicalDataTypeControl.value })),
      map(({ dbSystem, searchTerm }) => {
        if (!dbSystem) {
          return [];
        }
        return this.physicalDataTypeService.filterCategorizedPhysicalDataTypes(dbSystem, searchTerm ?? '');
      }),
      startWith([]),
    ),
    { initialValue: [] },
  );

  dataType = computed<DataModelDataType | null>(() => {
    const typeId = +this.dataTypeId();
    return this.store.dataTypes().find(type => type.typeId === typeId) ?? null;
  });

  constructor() {
    effect(() => {
      const dataType = this.dataType();
      const existingNames = this.store
        .dataTypes()
        .filter(existingType => existingType.typeId !== dataType?.typeId)
        .map(existingType => existingType.name);

      this.nameControl.setValidators(dataModelDataTypeNameValidators(existingNames));
      this.nameControl.updateValueAndValidity({ emitEvent: false });
    });

    effect(() => {
      const dataType = this.dataType();

      if (dataType === null) {
        if (!this.loading()) {
          void this.redirectToModel();
        }
        return;
      }

      this.propertiesForm.reset({
        name: dataType.name,
        parameters: dataType.parameters.map(parameter => parameter.name),
        ...untracked(() => this.currentMappings()),
      });
    });

    effect(() => {
      const mapping = this.currentMappings();

      if (mapping !== null) {
        this.propertiesForm.patchValue(mapping);
      }
    });
  }

  updateDataType(): void {
    if (this.propertiesForm.invalid) {
      this.propertiesForm.markAllAsTouched();
      return;
    }

    const typeId = this.dataType()?.typeId;

    if (typeId == null) {
      return;
    }

    const { name, parameters } = this.propertiesForm.getRawValue();
    const updatedDataType: DataModelDataType = {
      typeId,
      name,
      parameters: parameters.map(parameter => ({ name: parameter })),
      mappings: this.applyCurrentFormStateToMappings(),
    };

    this.updateLoading.set(true);
    this.error.set(null);

    this.store
      .updateDataType(updatedDataType)
      .pipe(
        finalize(() => this.updateLoading.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        error: () => this.error.set('GENERIC.ERROR_LABEL'),
      });
  }

  deleteDataType(): void {
    const typeId = this.dataType()?.typeId;

    if (typeId == null) {
      return;
    }

    this.dialogService
      .openConfirmationDialog('DATA_MODEL.DATA_TYPE.DELETE_TITLE', 'DATA_MODEL.DATA_TYPE.DELETE_DESCRIPTION', 'danger')
      .pipe(
        filter(result => result === true),
        tap(() => {
          this.deleteLoading.set(true);
          this.error.set(null);
        }),
        switchMap(() => this.store.deleteDataType(typeId)),
        finalize(() => this.deleteLoading.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: async result => {
          if (result === false) {
            this.error.set('DATA_MODEL.DATA_TYPE.IN_USE');
            return;
          }

          await this.redirectToModel();
        },
        error: () => this.error.set('GENERIC.ERROR_LABEL'),
      });
  }

  get nameControl() {
    return this.propertiesForm.controls.name;
  }

  get parametersControl() {
    return this.propertiesForm.controls.parameters;
  }

  get physicalDataTypeControl() {
    return this.propertiesForm.controls.physicalDataType;
  }

  private applyCurrentFormStateToMappings(): DataModelDataTypeMapping[] {
    const currentMappings = this.dataType()?.mappings ?? [];
    const dbSystem = this.contextState.dbSystem();

    if (dbSystem == null) {
      return currentMappings;
    }

    const updatedMapping = dataTypeMappingFromForm(dbSystem, this.propertiesForm.getRawValue());
    if (!updatedMapping) {
      return currentMappings.filter(mapping => mapping.dbSystem !== dbSystem);
    }

    const existingIndex = currentMappings.findIndex(mapping => mapping.dbSystem === dbSystem);

    return existingIndex !== -1
      ? currentMappings.map((m, i) => (i === existingIndex ? updatedMapping : m))
      : [...currentMappings, updatedMapping];
  }

  private async redirectToModel(): Promise<void> {
    await this.router.navigate(['/model', this.store.dataModelId]);
  }
}
