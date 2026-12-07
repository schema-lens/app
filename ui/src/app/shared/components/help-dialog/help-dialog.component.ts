import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { MarkdownViewComponent } from '../markdown-view/markdown-view.component';
import { AlertComponent } from '../alert/alert.component';
import { SectionHeaderComponent } from '../section-header/section-header.component';
import { HelpDialogData } from './help-dialog.model';

@Component({
  selector: 'app-help-dialog',
  templateUrl: './help-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatDialogModule,
    MatButton,
    MatIcon,
    MatProgressBar,
    TranslatePipe,
    MarkdownViewComponent,
    AlertComponent,
    SectionHeaderComponent,
  ],
})
export class HelpDialogComponent {
  data = inject<HelpDialogData>(MAT_DIALOG_DATA);
}
