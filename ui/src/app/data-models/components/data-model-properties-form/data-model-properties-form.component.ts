import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { MatInput } from '@angular/material/input';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { FormatGenericValidationErrorsPipe } from '../../../shared/pipes/format-generic-validation-errors.pipe';
import { noStartEndWhitespaceValidator } from '../../../core/validators/no-start-end-whitespace.validator';
import { DataModel, DataModelInput } from '../../models/data-model.model';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { SectionComponent } from '../../../shared/components/section/section.component';
import {
  SaveDeleteControlComponent
} from '../../../shared/components/save-delete-control/save-delete-control.component';
import {
  createConstraintNamePatternsFormGroup,
  DataModelConstraintNamePatternsFormComponent,
} from '../data-model-constraint-name-patterns-form/data-model-constraint-name-patterns-form.component';

@Component({
  selector: 'app-data-model-properties-form',
  templateUrl: './data-model-properties-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInput,
    TranslatePipe,
    FormatGenericValidationErrorsPipe,
    SectionComponent,
    SaveDeleteControlComponent,
    MatSlideToggle,
    DataModelConstraintNamePatternsFormComponent,
  ],
})
export class DataModelPropertiesFormComponent {
  properties = input<DataModel | null>(null);
  save = output<DataModelInput>();
  delete = output();

  private fb = inject(FormBuilder);
  propertiesForm = this.fb.nonNullable.group({
    name: this.fb.nonNullable.control('', [Validators.required, noStartEndWhitespaceValidator, Validators.maxLength(64)]),
    oracleEnabled: this.fb.nonNullable.control(true),
    constraintNamePatterns: createConstraintNamePatternsFormGroup(),
  });

  constructor() {
    toObservable(this.properties)
      .pipe(takeUntilDestroyed())
      .subscribe(properties => {
        if (properties !== null) {
          this.propertiesForm.reset({
            name: properties.name,
            oracleEnabled: properties.enabledContexts.oracleEnabled,
            constraintNamePatterns: properties.constraintNamePatterns,
          });
          this.propertiesForm.controls.constraintNamePatterns.enable();
        } else {
          this.propertiesForm.reset();
          this.propertiesForm.controls.constraintNamePatterns.disable();
        }
      });
  }

  submit(): void {
    if (this.propertiesForm.invalid) {
      this.propertiesForm.markAllAsTouched();
      return;
    }

    const { name, oracleEnabled, constraintNamePatterns } = this.propertiesForm.getRawValue();

    this.save.emit({
      name: name,
      enabledContexts: { oracleEnabled },
      constraintNamePatterns: this.properties() ? constraintNamePatterns : undefined,
    });
  }

  get nameControl() {
    return this.propertiesForm.controls.name;
  }
}
