import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { finalize } from 'rxjs';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import {
  createConstraintNamePatternsFormGroup,
  DataModelConstraintNamePatternsFormComponent,
} from '../../../data-models/components/data-model-constraint-name-patterns-form/data-model-constraint-name-patterns-form.component';
import { AlertComponent } from '../../../shared/components/alert/alert.component';
import { ProgressSpinnerComponent } from '../../../shared/components/progress-spinner/progress-spinner.component';
import { SectionComponent } from '../../../shared/components/section/section.component';
import { AdminConstraintNamePatternsService } from '../../services/admin-constraint-name-patterns.service';

@Component({
  selector: 'app-admin-constraint-name-patterns',
  templateUrl: './admin-constraint-name-patterns.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AlertComponent,
    DataModelConstraintNamePatternsFormComponent,
    MatButton,
    MatIcon,
    ProgressSpinnerComponent,
    SectionComponent,
    TranslatePipe,
  ],
})
export class AdminConstraintNamePatternsComponent {
  private adminConstraintNamePatternsService = inject(AdminConstraintNamePatternsService);
  private destroyRef = inject(DestroyRef);

  loadState = signal<'loading' | 'loaded' | 'failed'>('loading');
  saveInProgress = signal<boolean>(false);
  saveFailed = signal<boolean>(false);

  patternsForm = createConstraintNamePatternsFormGroup();

  constructor() {
    this.adminConstraintNamePatternsService.getPatterns().pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: patterns => {
        this.patternsForm.reset(patterns);
        this.loadState.set('loaded');
      },
      error: () => this.loadState.set('failed'),
    });
  }

  save(): void {
    this.saveInProgress.set(true);
    this.saveFailed.set(false);
    this.patternsForm.disable();

    this.adminConstraintNamePatternsService.updatePatterns(this.patternsForm.getRawValue()).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        this.saveInProgress.set(false);
        this.patternsForm.enable();
      }),
    ).subscribe({
      next: patterns => this.patternsForm.reset(patterns),
      error: () => this.saveFailed.set(true),
    });
  }
}
