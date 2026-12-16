import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { finalize } from 'rxjs';
import { LayoutHeaderAndContentComponent } from '../../../core/layouts/layout-header-and-content.component';
import {
  HOST_VALIDATIONS,
  HostValidationSetting,
  IP_VERSIONS,
  IpVersionSetting,
} from '../../../core/models/system-settings.model';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { AlertComponent } from '../../../shared/components/alert/alert.component';
import { FormatGenericValidationErrorsPipe } from '../../../shared/pipes/format-generic-validation-errors.pipe';
import { ProgressSpinnerComponent } from '../../../shared/components/progress-spinner/progress-spinner.component';
import { AdminSystemSettings } from '../../models/admin-system-settings.model';
import { AdminSystemSettingsService } from '../../services/admin-system-settings.service';

@Component({
  selector: 'app-admin-system-settings',
  templateUrl: './admin-system-settings.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AlertComponent,
    LayoutHeaderAndContentComponent,
    MatButton,
    MatFormFieldModule,
    MatOption,
    MatSelect,
    MatIcon,
    MatInput,
    MatSlideToggle,
    ProgressSpinnerComponent,
    ReactiveFormsModule,
    TranslatePipe,
    FormatGenericValidationErrorsPipe,
  ],
})
export class AdminSystemSettingsComponent {
  private adminSystemSettingsService = inject(AdminSystemSettingsService);
  private destroyRef = inject(DestroyRef);
  private fb = inject(FormBuilder);

  readonly HOST_VALIDATIONS = HOST_VALIDATIONS;
  readonly IP_VERSIONS = IP_VERSIONS;
  readonly LIMITS = [
    { control: 'maxProjectsPerUser' as const, label: 'ADMIN.SETTINGS.MAX_PROJECTS' },
    { control: 'maxModelsPerUser' as const, label: 'ADMIN.SETTINGS.MAX_MODELS' },
  ] as const;

  loadState = signal<'loading' | 'loaded' | 'failed'>('loading');
  saveInProgress = signal<boolean>(false);
  saveFailed = signal<boolean>(false);

  private limitValidators = [Validators.max(2147483647), Validators.pattern(/^\d+$/)];

  settingsForm = this.fb.nonNullable.group({
    registrationEnabled: this.fb.nonNullable.control(true),
    registrationCaptchaEnabled: this.fb.nonNullable.control(false),
    landingPageEnabled: this.fb.nonNullable.control(false),
    maxProjectsPerUser: this.fb.control<number | null>(null, this.limitValidators),
    maxModelsPerUser: this.fb.control<number | null>(null, this.limitValidators),
    hostValidation: this.fb.nonNullable.control<HostValidationSetting>('NON_LOCAL_IP'),
    ipVersion: this.fb.nonNullable.control<IpVersionSetting>('BOTH'),
  });

  constructor() {
    this.adminSystemSettingsService.getSettings().pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: settings => {
        this.settingsForm.reset(settings);
        this.loadState.set('loaded');
      },
      error: () => this.loadState.set('failed'),
    });
  }

  save(): void {
    this.saveInProgress.set(true);
    this.saveFailed.set(false);
    this.settingsForm.disable();

    this.adminSystemSettingsService.updateSettings(this.settingsForm.getRawValue()).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        this.saveInProgress.set(false);
        this.settingsForm.enable();
      }),
    ).subscribe({
      next: (settings: AdminSystemSettings) => this.settingsForm.reset(settings),
      error: () => this.saveFailed.set(true),
    });
  }
}
