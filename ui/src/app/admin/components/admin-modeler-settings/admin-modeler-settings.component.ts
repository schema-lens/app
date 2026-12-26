import { ChangeDetectionStrategy, Component } from '@angular/core';
import { LayoutHeaderAndContentComponent } from '../../../core/layouts/layout-header-and-content.component';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { AdminConstraintNamePatternsComponent } from '../admin-constraint-name-patterns/admin-constraint-name-patterns.component';
import { AdminDataTypesComponent } from '../admin-data-types/admin-data-types.component';

@Component({
  selector: 'app-admin-modeler-settings',
  template: `
    <app-layout-header-and-content [title]="('ADMIN.MODELER_SETTINGS.LABEL' | translate)()">
      <app-admin-data-types />
      <app-admin-constraint-name-patterns />
    </app-layout-header-and-content>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    LayoutHeaderAndContentComponent,
    TranslatePipe,
    AdminDataTypesComponent,
    AdminConstraintNamePatternsComponent,
  ],
})
export class AdminModelerSettingsComponent {
}
