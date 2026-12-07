import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { DataModelerDialogService } from '../data-modeler-dialog.service';

@Component({
  selector: 'app-data-modeler-help-action',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      mat-icon-button
      [matTooltip]="('DATA_MODEL.MODELER.ACTIONS.HELP_TOOLTIP' | translate)()"
      (click)="dialogs.openHelpDialog()"
    >
      <mat-icon>help_outline</mat-icon>
    </button>
  `,
  imports: [MatIconButton, MatIcon, MatTooltip, TranslatePipe],
})
export class DataModelerHelpActionComponent {
  dialogs = inject(DataModelerDialogService);
}
