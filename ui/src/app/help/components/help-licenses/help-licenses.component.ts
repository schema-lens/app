import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Observable } from 'rxjs';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { LayoutHeaderAndContentComponent } from '../../../core/layouts/layout-header-and-content.component';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { ProgressSpinnerComponent } from '../../../shared/components/progress-spinner/progress-spinner.component';
import { AlertComponent } from '../../../shared/components/alert/alert.component';
import { SectionComponent } from '../../../shared/components/section/section.component';
import { HelpLicenseService } from '../../services/help-license.service';
import { DependencyLicense } from '../../models/dependency-license.model';
import { HelpLicenseItemComponent } from '../help-license-item/help-license-item.component';

@Component({
  selector: 'app-help-licenses',
  templateUrl: './help-licenses.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    LayoutHeaderAndContentComponent,
    TranslatePipe,
    ProgressSpinnerComponent,
    AlertComponent,
    SectionComponent,
    MatFormField,
    MatLabel,
    MatInput,
    HelpLicenseItemComponent,
  ],
})
export class HelpLicensesComponent {
  private helpLicenseService = inject(HelpLicenseService);
  readonly schemaLensLicense = this.helpLicenseService.getSchemaLensLicense();

  readonly groups = [
    this.createGroup('HELP.LICENSES_UI_LABEL', () => this.helpLicenseService.getUiDependencyLicenses()),
    this.createGroup('HELP.LICENSES_API_LABEL', () => this.helpLicenseService.getApiDependencyLicenses()),
    this.createGroup('HELP.LICENSES_FORMATTER_LABEL', () => this.helpLicenseService.getFormatterDependencyLicenses()),
  ];

  query = signal<string>('');

  private createGroup(titleKey: string, stream: () => Observable<DependencyLicense[]>) {
    const dependenciesResource = rxResource({ stream, defaultValue: [] });

    const filteredDependencies = computed(() => {
      const query = this.query().trim().toLocaleLowerCase();

      return dependenciesResource.hasValue()
        ? dependenciesResource.value().filter(dependency =>
          [dependency.name, dependency.version ?? '', ...dependency.licenses.map(license => license.name)].some(value =>
            value.toLocaleLowerCase().includes(query),
          ))
        : [];
    });

    return { titleKey, dependenciesResource, filteredDependencies };
  }
}
