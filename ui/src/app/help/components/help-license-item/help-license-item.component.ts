import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { DependencyLicense } from '../../models/dependency-license.model';

@Component({
  selector: 'app-help-license-item',
  templateUrl: './help-license-item.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
  ],
})
export class HelpLicenseItemComponent {
  dependency = input.required<DependencyLicense>();
}
