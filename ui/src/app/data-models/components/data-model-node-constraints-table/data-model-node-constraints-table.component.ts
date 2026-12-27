import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatMenu, MatMenuContent, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatTableModule } from '@angular/material/table';
import { MatTooltip } from '@angular/material/tooltip';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { DataModelConstraint } from '../../models/data-model-constraint.model';
import { DataModelConstraintIconComponent } from '../data-model-constraint-icon/data-model-constraint-icon.component';

@Component({
  selector: 'app-data-model-node-constraints-table',
  templateUrl: './data-model-node-constraints-table.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatTableModule,
    MatIconButton,
    MatIcon,
    MatMenu,
    MatMenuTrigger,
    MatMenuContent,
    MatMenuItem,
    MatTooltip,
    DataModelConstraintIconComponent,
    TranslatePipe,
  ],
})
export class DataModelNodeConstraintsTableComponent {
  constraints = input.required<DataModelConstraint[]>();
  compact = input<boolean>(false);
  renameConstraint = output<DataModelConstraint>();
  deleteConstraint = output<DataModelConstraint>();

  displayedColumns = computed(() =>
    this.compact() ? ['icon', 'name', 'fields', 'actions'] : ['icon', 'name', 'type', 'fields', 'actions'],
  );

  trackById(_index: number, constraint: DataModelConstraint): string {
    const edgeId = 'edgeId' in constraint ? constraint.edgeId : null;
    const fieldName = constraint.type === 'CHECK' ? constraint.fieldNames[0] : null;
    return `${constraint.constraintId}-${constraint.type}-${edgeId}-${fieldName}`;
  }
}
