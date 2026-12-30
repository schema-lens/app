import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { TranslatePipe } from '../../core/translate/translate.pipe';
import { TranslationParams } from '../../core/translate/translate.types';
import { DataModelEditSessionService } from './data-model-edit-session.service';

interface EditStatus {
  type: 'editing' | 'viewing' | 'disconnected';
  icon: string;
  labelKey: string;
  detail?: { key: string; params?: TranslationParams };
  canReload?: boolean;
}

@Component({
  selector: 'app-data-model-edit-status',
  template: `
    @if (editStatus(); as status) {
      <div class="data-model-edit-status data-model-edit-status--{{ status.type }}" role="status">
        <mat-icon class="data-model-edit-status__icon">{{ status.icon }}</mat-icon>
        <span class="data-model-edit-status__text">
          <strong>{{ (status.labelKey | translate)() }}</strong>
          @if (status.detail; as detail) {
            · {{ (detail.key | translate: detail.params)() }}
          }
        </span>
        @if (status.canReload) {
          <button mat-button type="button" class="data-model-edit-status__reload" (click)="reload()">
            {{ ('DATA_MODEL.EDIT_SESSION.STATUS.RELOAD_TO_EDIT' | translate)() }}
          </button>
        }
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButton, MatIcon, TranslatePipe],
})
export class DataModelEditStatusComponent {
  private session = inject(DataModelEditSessionService);

  editStatus = computed<EditStatus | null>(() => {
    const status = this.session.status();

    if (this.session.connectionLost()) {
      return { type: 'disconnected', icon: 'warning', labelKey: 'DATA_MODEL.EDIT_SESSION.STATUS.CONNECTION_LOST' };
    }

    if (!status) {
      return null;
    }

    if (status.held) {
      return { type: 'editing', icon: 'edit', labelKey: 'DATA_MODEL.EDIT_SESSION.STATUS.EDITING' };
    }

    const viewing = { type: 'viewing', icon: 'visibility', labelKey: 'DATA_MODEL.EDIT_SESSION.STATUS.VIEWING' } as const;

    if (status.editor) {
      const { username, isCurrentUser, location, locationName } = status.editor;
      const current = this.session.location();
      const isSameDiagram = location.type === 'DIAGRAM' && current.type === 'DIAGRAM' && location.id === current.id;
      const place = isSameDiagram ? 'THIS_DIAGRAM' : location.type;

      return {
        ...viewing,
        detail: {
          key: isCurrentUser ? 'DATA_MODEL.EDIT_SESSION.STATUS.EDITED_BY_YOU' : 'DATA_MODEL.EDIT_SESSION.STATUS.EDITED_BY',
          params: { username, name: locationName ?? '', place: place !== 'PROPERTIES' && !locationName ? 'UNKNOWN' : place },
        },
      };
    }

    if (status.role === 'VIEWER') {
      return { ...viewing, detail: { key: 'DATA_MODEL.EDIT_SESSION.STATUS.VIEWER_ROLE' } };
    }

    return { ...viewing, canReload: true };
  });

  reload(): void {
    window.location.reload();
  }
}
