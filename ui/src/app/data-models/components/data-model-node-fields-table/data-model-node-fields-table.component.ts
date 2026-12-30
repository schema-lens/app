import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  output,
  OutputEmitterRef,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatTable, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatCellDef, MatCell, MatHeaderRowDef, MatHeaderRow, MatRowDef, MatRow, MatFooterCellDef, MatFooterCell, MatFooterRowDef, MatFooterRow } from '@angular/material/table';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { MatMenu, MatMenuContent, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { CdkDrag, CdkDragHandle, CdkDropList, CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { take } from 'rxjs';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { DirectResolvedField, EdgeResolvedField, InheritedResolvedField, ResolvedField, UnifiedResolvedField } from '../../models/resolved-field.model';
import { DataModelEdge } from '../../models/data-model-edge.model';
import { StatusIconComponent } from '../../../shared/components/status-icon/status-icon.component';
import { DataModelDataType } from '../../models/data-model-data-type.model';
import { DataModelDataTypePipe } from '../../pipes/data-model-data-type.pipe';

export interface UnifyFieldsRequest {
  first: InheritedResolvedField;
  second: InheritedResolvedField;
}

@Component({
  selector: 'app-data-model-node-fields-table',
  templateUrl: 'data-model-node-fields-table.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatTable,
    MatColumnDef,
    MatHeaderCellDef,
    MatHeaderCell,
    MatCellDef,
    MatCell,
    MatHeaderRowDef,
    MatHeaderRow,
    MatRowDef,
    MatRow,
    MatFooterCellDef,
    MatFooterCell,
    MatFooterRowDef,
    MatFooterRow,
    MatIconButton,
    MatIcon,
    MatTooltip,
    MatMenu,
    MatMenuTrigger,
    MatMenuContent,
    MatMenuItem,
    CdkDropList,
    CdkDrag,
    CdkDragHandle,
    TranslatePipe,
    StatusIconComponent,
    DataModelDataTypePipe,
  ],
})
export class DataModelNodeFieldsTableComponent {
  fields = input.required<ResolvedField[]>();
  dataTypes = input.required<DataModelDataType[]>();
  compact = input<boolean>(false);
  readOnly = input<boolean>(false);
  orderChanged = output<ResolvedField[]>();
  editDirectField = output<DirectResolvedField>();
  deleteDirectField = output<DirectResolvedField>();
  editEdgeField = output<EdgeResolvedField>();
  unifyFields = output<UnifyFieldsRequest>();
  renameUnifiedField = output<UnifiedResolvedField>();
  splitField = output<UnifiedResolvedField>();
  goToEdge = output<DataModelEdge>();

  private readonly destroyRef = inject(DestroyRef);

  displayedColumns = computed(() => {
    const columns = this.compact() ? ['name', 'actions'] : ['name', 'type', 'nullable', 'actions'];
    return this.readOnly() ? columns : ['drag', ...columns];
  });

  unificationOptions(field: InheritedResolvedField): InheritedResolvedField[] {
    return this.fields().filter((row): row is InheritedResolvedField =>
      row.source !== 'direct' && row !== field && row.field.sourceNodeFieldId === field.field.sourceNodeFieldId,
    );
  }

  emitValueAfterRowMenuRestoresFocus<T>(rowMenuTrigger: MatMenuTrigger, action: OutputEmitterRef<T>, value: T): void {
    rowMenuTrigger.menuClosed
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => action.emit(value));
  }

  onDrop(event: CdkDragDrop<ResolvedField[]>): void {
    if (event.previousIndex === event.currentIndex) {
      return;
    }

    const reordered = [...this.fields()];
    moveItemInArray(reordered, event.previousIndex, event.currentIndex);
    this.orderChanged.emit(reordered);
  }
}
