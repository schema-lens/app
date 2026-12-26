import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { DataModelConstraintType } from '../../models/data-model-constraint.model';

const TYPE_TO_ICON: Record<DataModelConstraintType, string> = {
  PRIMARY_KEY: 'key',
  FOREIGN_KEY: 'key_vertical',
  UNIQUE: 'verified',
  CHECK: 'lock',
};

@Component({
  selector: 'app-data-model-constraint-icon',
  template: `<mat-icon [matTooltip]="('DATA_MODEL.NODE.CONSTRAINT_TYPE.' + type() | translate)()">{{ icon() }}</mat-icon>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatIcon,
    MatTooltip,
    TranslatePipe,
  ],
})
export class DataModelConstraintIconComponent {
  type = input.required<DataModelConstraintType>();
  icon = computed(() => TYPE_TO_ICON[this.type()]);
}
