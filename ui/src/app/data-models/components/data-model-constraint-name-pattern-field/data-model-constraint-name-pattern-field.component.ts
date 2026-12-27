import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { FormatGenericValidationErrorsPipe } from '../../../shared/pipes/format-generic-validation-errors.pipe';
import { DataModelConstraintType } from '../../models/data-model-constraint.model';

const TYPE_TO_PLACEHOLDERS: Record<DataModelConstraintType, string> = {
  PRIMARY_KEY: '{table}',
  FOREIGN_KEY: '{table}, {referenced_table}',
  UNIQUE: '{table}, {referenced_table}',
  CHECK: '{table}, {column}',
};

@Component({
  selector: 'app-data-model-constraint-name-pattern-field',
  templateUrl: './data-model-constraint-name-pattern-field.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInput, TranslatePipe, FormatGenericValidationErrorsPipe],
})
export class DataModelConstraintNamePatternFieldComponent {
  control = input.required<FormControl<string | null>>();
  label = input.required<string>();
  type = input.required<DataModelConstraintType>();
  required = input<boolean>(true);

  placeholders = computed(() => TYPE_TO_PLACEHOLDERS[this.type()]);
}
