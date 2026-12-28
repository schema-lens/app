import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { DataModelerState } from '../data-modeler.state';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { DataModelEditSessionService } from '../../edit-session/data-model-edit-session.service';

@Component({
  selector: 'app-data-modeler-save-action',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      mat-icon-button
      [disabled]="loading() || !hasUnsavedPositions() || !canEdit()"
      [matTooltip]="('GENERIC.SAVE_LABEL' | translate)()"
      (click)="save.emit()"
    >
      <mat-icon>save</mat-icon>
    </button>
  `,
  imports: [MatIconButton, MatIcon, MatTooltip, TranslatePipe],
})
export class DataModelerSaveActionComponent {
  loading = inject(DataModelerState).loading;
  canEdit = inject(DataModelEditSessionService).canEdit;
  hasUnsavedPositions = input.required<boolean>();
  save = output();
}
