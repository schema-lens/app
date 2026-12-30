import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgTemplateOutlet } from '@angular/common';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatError, MatFormField, MatInput, MatLabel } from '@angular/material/input';
import { MatOption, MatSelect, MatSelectTrigger } from '@angular/material/select';
import { MatTooltip } from '@angular/material/tooltip';
import {
  MatExpansionPanel,
  MatExpansionPanelContent,
  MatExpansionPanelHeader,
  MatExpansionPanelTitle,
} from '@angular/material/expansion';
import { MatIcon } from '@angular/material/icon';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { FormatGenericValidationErrorsPipe } from '../../../shared/pipes/format-generic-validation-errors.pipe';
import { SectionComponent } from '../../../shared/components/section/section.component';
import {
  DataModelImportPhysicalType,
  DataModelImportTypeAction,
  DataModelImportTypeDecision,
  DataModelImportTypeDecisionDraft,
  DataModelImportDataType,
} from '../../models/data-model-import.model';
import { DataModelImportService } from '../../services/data-model-import.service';
import { dataModelDataTypeNameValidators } from '../../validators/data-model-name.validators';

type DecisionForm = FormGroup<{
  action: FormControl<DataModelImportTypeAction | null>;
  typeId: FormControl<number | null>;
  newTypeName: FormControl<string>;
}>;

interface DecisionRow {
  physicalType: DataModelImportPhysicalType;
  typeOptions: DataModelImportDataType[];
  form: DecisionForm;
}

const MAX_TYPE_NAME_LENGTH = 40;

@Component({
  selector: 'app-data-model-import-type-mapping',
  templateUrl: './data-model-import-type-mapping.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatFormField,
    MatLabel,
    MatInput,
    MatError,
    MatSelect,
    MatSelectTrigger,
    MatOption,
    MatTooltip,
    MatExpansionPanel,
    MatExpansionPanelHeader,
    MatExpansionPanelTitle,
    MatExpansionPanelContent,
    MatIcon,
    NgTemplateOutlet,
    SectionComponent,
    FormatGenericValidationErrorsPipe,
    TranslatePipe,
  ],
})
export class DataModelImportTypeMappingComponent {
  physicalTypes = input.required<DataModelImportPhysicalType[]>();
  dataTypes = input.required<DataModelImportDataType[]>();
  drafts = input.required<Map<string, DataModelImportTypeDecisionDraft>>();

  draftsChange = output<DataModelImportTypeDecisionDraft[]>();
  decisionsChange = output<DataModelImportTypeDecision[] | null>();

  private fb = inject(FormBuilder);
  private importService = inject(DataModelImportService);
  private destroyRef = inject(DestroyRef);

  private rowsByType = new Map<string, DecisionRow>();

  readonly actions: DataModelImportTypeAction[] = ['EXISTING', 'CREATE_EXACT', 'CREATE_PARAMETERIZED'];

  rows = signal<DecisionRow[]>([]);
  missingRows = computed(() => this.rows().filter(row => row.physicalType.matchingTypeIds.length === 0));
  matchedRows = computed(() => this.rows().filter(row => row.physicalType.matchingTypeIds.length > 0));
  matchedExpanded = signal<boolean>(false);

  constructor() {
    effect(() => {
      const physicalTypes = this.physicalTypes();
      untracked(() => this.updateRows(physicalTypes));
    });
  }

  validate(): boolean {
    const invalidRows = this.rows().filter(row => row.form.invalid);
    invalidRows.forEach(row => row.form.markAllAsTouched());

    if (invalidRows.some(row => this.matchedRows().includes(row))) {
      this.matchedExpanded.set(true);
    }

    return invalidRows.length === 0;
  }

  onActionChange(row: DecisionRow): void {
    const action = row.form.controls.action.value;
    const defaultName = action ? this.importService.defaultTypeName(row.physicalType, action) : null;

    row.form.patchValue({ newTypeName: this.freeTypeName(defaultName) }, { emitEvent: false });
    this.updateEnabledControls(row);
    this.emitDecisions();
  }

  isActionAvailable(row: DecisionRow, action: DataModelImportTypeAction): boolean {
    return this.importService.isActionAvailable(row.physicalType, action);
  }

  isMatchingType(row: DecisionRow, typeId: number | null): boolean {
    return typeId !== null && row.physicalType.matchingTypeIds.includes(typeId);
  }

  replacedPhysicalType(row: DecisionRow): string | null {
    const { action, typeId } = row.form.getRawValue();

    if (action !== 'EXISTING' || typeId === null || this.isMatchingType(row, typeId)) {
      return null;
    }

    return this.dataTypes().find(type => type.typeId === typeId)?.physicalType ?? '-';
  }

  typeName(typeId: number | null): string {
    return this.dataTypes().find(type => type.typeId === typeId)?.name ?? '';
  }

  private emitDecisions(): void {
    const rows = this.rows();

    this.draftsChange.emit(rows.map(({ physicalType: { physicalType }, form }) => ({ physicalType, ...form.getRawValue() })));

    if (rows.some(row => row.form.invalid)) {
      this.decisionsChange.emit(null);
      return;
    }

    this.decisionsChange.emit(rows.map<DataModelImportTypeDecision>(row => {
      const { action, typeId, newTypeName } = row.form.getRawValue();
      const isExisting = action === 'EXISTING';

      return {
        physicalType: row.physicalType.physicalType,
        action: action as DataModelImportTypeAction,
        typeId: isExisting ? typeId : null,
        newTypeName: isExisting ? null : newTypeName.trim(),
      };
    }));
  }

  private updateRows(physicalTypes: DataModelImportPhysicalType[]): void {
    const rows = [...physicalTypes]
      .sort((a, b) =>
        (a.familyTemplate ?? a.physicalType).localeCompare(b.familyTemplate ?? b.physicalType)
        || a.physicalType.localeCompare(b.physicalType))
      .map(physicalType => {
        const existing = this.rowsByType.get(physicalType.physicalType);

        if (existing) {
          existing.physicalType = physicalType;
          return existing;
        }

        const row = this.createRow(physicalType);
        this.patchRow(row, this.drafts().get(physicalType.physicalType) ?? this.suggestDraft(physicalType));
        row.form.valueChanges
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe(() => this.emitDecisions());

        this.rowsByType.set(physicalType.physicalType, row);
        return row;
      });

    this.rows.set(rows);
    this.emitDecisions();
  }

  private suggestDraft(physicalType: DataModelImportPhysicalType): DataModelImportTypeDecisionDraft {
    const draft = this.importService.suggestDecision(physicalType);
    return { ...draft, newTypeName: this.freeTypeName(draft.newTypeName) };
  }

  private createRow(physicalType: DataModelImportPhysicalType): DecisionRow {
    const matching = physicalType.matchingTypeIds
      .map(typeId => this.dataTypes().find(type => type.typeId === typeId))
      .filter(type => type !== undefined);
    const others = this.dataTypes()
      .filter(type => !physicalType.matchingTypeIds.includes(type.typeId))
      .sort((a, b) => a.name.localeCompare(b.name));

    return {
      physicalType,
      typeOptions: [...matching, ...others],
      form: this.fb.group({
        action: this.fb.control<DataModelImportTypeAction | null>(null, Validators.required),
        typeId: this.fb.control<number | null>(null, Validators.required),
        newTypeName: this.fb.nonNullable.control('', dataModelDataTypeNameValidators(this.dataTypes().map(type => type.name))),
      }),
    };
  }

  private freeTypeName(name: string | null): string {
    if (!name) {
      return '';
    }

    const taken = new Set(this.dataTypes().map(type => type.name.toUpperCase()));
    let candidate = name.slice(0, MAX_TYPE_NAME_LENGTH);

    for (let index = 2; taken.has(candidate.toUpperCase()); index++) {
      const suffix = ` ${index}`;
      candidate = name.slice(0, MAX_TYPE_NAME_LENGTH - suffix.length) + suffix;
    }

    return candidate;
  }

  private patchRow(row: DecisionRow, draft: DataModelImportTypeDecisionDraft): void {
    row.form.setValue({
      action: draft.action,
      typeId: draft.typeId,
      newTypeName: draft.newTypeName ?? '',
    }, { emitEvent: false });
    this.updateEnabledControls(row);
  }

  private updateEnabledControls(row: DecisionRow): void {
    const { action, typeId, newTypeName } = row.form.controls;

    if (action.value === 'EXISTING') {
      typeId.enable({ emitEvent: false });
      newTypeName.disable({ emitEvent: false });
    } else if (action.value !== null) {
      typeId.disable({ emitEvent: false });
      newTypeName.enable({ emitEvent: false });
    } else {
      typeId.disable({ emitEvent: false });
      newTypeName.disable({ emitEvent: false });
    }
  }
}
