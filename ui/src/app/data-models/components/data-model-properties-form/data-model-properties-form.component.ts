import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { MatInput } from '@angular/material/input';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { FormatGenericValidationErrorsPipe } from '../../../shared/pipes/format-generic-validation-errors.pipe';
import { noStartEndWhitespaceValidator } from '../../../core/validators/no-start-end-whitespace.validator';
import { DataModel, DataModelProperties } from '../../models/data-model.model';
import { ProjectService } from '../../../projects/services/project.service';
import { ProjectCollaborationRole } from '../../../projects/models/project-collaboration-role.model';
import { MatSelectModule } from '@angular/material/select';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { SectionComponent } from '../../../shared/components/section/section.component';
import {
  SaveDeleteControlComponent
} from '../../../shared/components/save-delete-control/save-delete-control.component';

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
    MatSelectModule,
  ],
})
export class DataModelPropertiesFormComponent {
  properties = input<DataModel | null>(null);
  readOnly = input<boolean>(false);
  save = output<DataModelProperties>();
  delete = output();

  private fb = inject(FormBuilder);
  propertiesForm = this.fb.nonNullable.group({
    name: this.fb.nonNullable.control('', [Validators.required, noStartEndWhitespaceValidator, Validators.maxLength(64)]),
    oracleEnabled: this.fb.nonNullable.control(true),
    projectId: this.fb.control<string | null>(null),
  });

  private projects = inject(ProjectService).projects;
  projectOptions = computed(() => {
    const current = this.properties()?.project;
    const shareable = this.projects().filter(project => project.currentUserRole !== ProjectCollaborationRole.VIEWER);
    return current && !shareable.some(project => project.id === current.id) ? [current, ...shareable] : shareable;
  });

  constructor() {
    toObservable(this.properties)
      .pipe(takeUntilDestroyed())
      .subscribe(properties => {
        if (properties !== null) {
          this.propertiesForm.reset({
            name: properties.name,
            oracleEnabled: properties.enabledContexts.oracleEnabled,
            projectId: properties.project?.id ?? null,
          });
        } else {
          this.propertiesForm.reset();
        }
      });

    effect(() => {
      const isOwner = (this.properties()?.role ?? 'OWNER') === 'OWNER';

      if (this.readOnly()) {
        this.propertiesForm.disable({ emitEvent: false });
        return;
      }

      this.propertiesForm.enable({ emitEvent: false });
      if (!isOwner) {
        this.propertiesForm.controls.projectId.disable({ emitEvent: false });
      }
    });
  }

  submit(): void {
    if (this.propertiesForm.invalid) {
      this.propertiesForm.markAllAsTouched();
      return;
    }

    const { name, oracleEnabled, projectId } = this.propertiesForm.getRawValue();

    this.save.emit({
      id: this.properties()?.id ?? null,
      name: name,
      enabledContexts: { oracleEnabled },
      projectId,
    });
  }

  get nameControl() {
    return this.propertiesForm.controls.name;
  }
}
