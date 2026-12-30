import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { TranslatePipe } from '../../core/translate/translate.pipe';

export interface DataModelInactivityDialogData {
  expiresAt: number;
}

@Component({
  selector: 'app-data-model-inactivity-dialog',
  template: `
    <h2 mat-dialog-title>{{ ('DATA_MODEL.EDIT_SESSION.INACTIVITY.TITLE' | translate)() }}</h2>
    <mat-dialog-content>
      {{ ('DATA_MODEL.EDIT_SESSION.INACTIVITY.DESCRIPTION' | translate: { seconds: secondsLeft() })() }}
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-flat-button [mat-dialog-close]="true">
        {{ ('DATA_MODEL.EDIT_SESSION.INACTIVITY.KEEP_EDITING' | translate)() }}
      </button>
    </mat-dialog-actions>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule, MatButton, TranslatePipe],
})
export class DataModelInactivityDialogComponent {
  private expiresAt = inject<DataModelInactivityDialogData>(MAT_DIALOG_DATA).expiresAt;
  secondsLeft = signal<number>(this.calculateSecondsLeft());

  constructor() {
    const timer = setInterval(() => this.secondsLeft.set(this.calculateSecondsLeft()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  private calculateSecondsLeft(): number {
    return Math.max(0, Math.ceil((this.expiresAt - Date.now()) / 1000));
  }
}
