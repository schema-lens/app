import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatError, MatFormField, MatInput, MatLabel } from '@angular/material/input';
import { MatAutocomplete, MatAutocompleteTrigger, MatOption } from '@angular/material/autocomplete';
import { FormatGenericValidationErrorsPipe } from '../../../shared/pipes/format-generic-validation-errors.pipe';
import { DataModelDataType } from '../../models/data-model-data-type.model';

@Component({
  selector: 'app-data-model-data-type-name-field',
  templateUrl: './data-model-data-type-name-field.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatFormField,
    MatLabel,
    MatInput,
    MatAutocomplete,
    MatAutocompleteTrigger,
    MatOption,
    MatError,
    FormatGenericValidationErrorsPipe,
  ],
})
export class DataModelDataTypeNameFieldComponent {
  dataTypes = input.required<DataModelDataType[]>();
  control = input.required<FormControl<string | null>>();
  label = input.required<string>();

  private filterText = signal('');

  filteredTypes = computed(() => {
    const filter = this.filterText().toUpperCase();
    const dataTypes = this.dataTypes();
    return filter ? dataTypes.filter(type => type.name.toUpperCase().includes(filter)) : dataTypes;
  });

  updateFilter(text: string): void {
    this.filterText.set(text === this.control().value ? '' : text);
  }
}
