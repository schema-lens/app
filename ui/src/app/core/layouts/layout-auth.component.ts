import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatProgressBar } from '@angular/material/progress-bar';
import { ReactiveFormsModule } from '@angular/forms';
import { AlertComponent } from '../../shared/components/alert/alert.component';

@Component({
  selector: 'app-layout-auth',
  templateUrl: './layout-auth.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AlertComponent,
    MatProgressBar,
    ReactiveFormsModule,
  ],
})
export class LayoutAuthComponent {
  appTitle = input.required<string>();
  title = input.required<string>();
  loading = input<boolean>(false);
  error = input<string | null>(null);
}
