import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { FormatGenericValidationErrorsPipe } from '../../../shared/pipes/format-generic-validation-errors.pipe';
import { DataModelConstraintNamePatterns } from '../../models/data-model-constraint-name-patterns.model';
import { DataModelConstraintType } from '../../models/data-model-constraint.model';
import {
  dataModelRelationshipConstraintNamePatternValidators,
  dataModelTableConstraintNamePatternValidators,
} from '../../validators/data-model-constraint-name-pattern.validators';

type ConstraintNamePatternsFormGroup = FormGroup<Record<keyof DataModelConstraintNamePatterns, FormControl<string>>>;

interface ConstraintNamePatternField {
  control: keyof DataModelConstraintNamePatterns;
  type: DataModelConstraintType;
  placeholders: string;
}

export function createConstraintNamePatternsFormGroup(): ConstraintNamePatternsFormGroup {
  return new FormGroup({
    primaryKey: new FormControl('', { nonNullable: true, validators: dataModelTableConstraintNamePatternValidators() }),
    foreignKey: new FormControl('', { nonNullable: true, validators: dataModelRelationshipConstraintNamePatternValidators() }),
    unique: new FormControl('', { nonNullable: true, validators: dataModelRelationshipConstraintNamePatternValidators() }),
  });
}

@Component({
  selector: 'app-data-model-constraint-name-patterns-form',
  templateUrl: './data-model-constraint-name-patterns-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInput, TranslatePipe, FormatGenericValidationErrorsPipe],
})
export class DataModelConstraintNamePatternsFormComponent {
  form = input.required<ConstraintNamePatternsFormGroup>();

  readonly fields: ConstraintNamePatternField[] = [
    { control: 'primaryKey', type: 'PRIMARY_KEY', placeholders: '{table}' },
    { control: 'foreignKey', type: 'FOREIGN_KEY', placeholders: '{table}, {referenced_table}' },
    { control: 'unique', type: 'UNIQUE', placeholders: '{table}, {referenced_table}' },
  ];
}
