import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { DataModelConstraintNamePatterns } from '../../models/data-model-constraint-name-patterns.model';
import { DataModelConstraintType } from '../../models/data-model-constraint.model';
import {
  DataModelConstraintNamePatternFieldComponent,
} from '../data-model-constraint-name-pattern-field/data-model-constraint-name-pattern-field.component';
import {
  dataModelRelationshipConstraintNamePatternValidators,
  dataModelTableConstraintNamePatternValidators,
} from '../../validators/data-model-constraint-name-pattern.validators';

type ConstraintNamePatternsFormGroup = FormGroup<Record<keyof DataModelConstraintNamePatterns, FormControl<string>>>;

interface ConstraintNamePatternField {
  control: keyof DataModelConstraintNamePatterns;
  type: DataModelConstraintType;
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
  imports: [ReactiveFormsModule, DataModelConstraintNamePatternFieldComponent, TranslatePipe],
})
export class DataModelConstraintNamePatternsFormComponent {
  form = input.required<ConstraintNamePatternsFormGroup>();

  readonly fields: ConstraintNamePatternField[] = [
    { control: 'primaryKey', type: 'PRIMARY_KEY' },
    { control: 'foreignKey', type: 'FOREIGN_KEY' },
    { control: 'unique', type: 'UNIQUE' },
  ];
}
