import { ChangeDetectionStrategy, Component, forwardRef, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';
import { MatListOption, MatSelectionList, MatSelectionListChange } from '@angular/material/list';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { SectionComponent } from '../../../shared/components/section/section.component';

@Component({
  selector: 'app-table-selection-list',
  templateUrl: './table-selection-list.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatSelectionList,
    MatListOption,
    FormsModule,
    NgTemplateOutlet,
    TranslatePipe,
    SectionComponent,
  ],
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => TableSelectionListComponent), multi: true },
  ]
})
export class TableSelectionListComponent implements ControlValueAccessor {
  tableNames = input.required<string[]>();
  showHeader = input<boolean>(true);
  selectedTableNames = signal<string[]>([]);

  disabled = signal<boolean>(false);
  private onChange: (value: string[]) => void = () => void 0;
  private onTouched = (): void => void 0;

  registerOnChange(fn: (value: string[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
  }

  writeValue(value: string[]): void {
    const tableNames = this.tableNames();
    this.selectedTableNames.set((value ?? []).filter(table => tableNames.includes(table)));
  }

  // handles only changes made by the user, ngModelChange is emitted also when a selected option is removed from the list
  onSelectionChange({ source }: MatSelectionListChange): void {
    const value = source.options.filter(option => option.selected).map(option => option.value as string);
    this.selectedTableNames.set(value);
    this.onChange(value);
    this.onInteraction();
  }

  onInteraction(): void {
    this.onTouched();
  }
}
