import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { DataModelField } from '../models/data-model-node.model';
import { DialogService } from '../../core/dialog.service';
import { DataModelStore } from '../data-model.store';
import { MatDialog } from '@angular/material/dialog';
import {
  DataModelNodeFieldFormDialogComponent,
  DataModelNodeFieldFormDialogData,
  DataModelNodeFieldFormValue,
} from '../components/data-model-node-field-form-dialog/data-model-node-field-form-dialog.component';
import {
  DataModelEdgeFieldFormDialogComponent,
  DataModelEdgeFieldFormDialogData,
} from '../components/data-model-edge-field-form-dialog/data-model-edge-field-form-dialog.component';
import { DataModelEdgeField } from '../models/data-model-edge.model';
import { DataModelConstraint } from '../models/data-model-constraint.model';
import {
  dataModelConstraintNameValidators,
  dataModelDataTypeNameValidators,
  dataModelDiagramNameValidators,
  dataModelFieldNameValidators,
  dataModelNodeNameValidators,
} from '../validators/data-model-name.validators';

export const NODE_FIELD_ADD_BUTTON_ID = 'node-editor-add-field-button';

@Injectable({ providedIn: 'root' })
export class DataModelDialogService {
  private dialogService = inject(DialogService);
  private matDialog = inject(MatDialog);
  private store = inject(DataModelStore);

  openCreateDiagramDialog(): Observable<string | null> {
    return this.dialogService.openInputDialog({
      titleKey: 'DATA_MODEL.DIAGRAM.CREATE.TITLE',
      labelKey: 'DATA_MODEL.DIAGRAM.CREATE.LABEL',
      validators: dataModelDiagramNameValidators(),
    });
  }

  openCreateNodeDialog(existingNames: string[]): Observable<string | null> {
    return this.dialogService.openInputDialog({
      titleKey: 'DATA_MODEL.NODE.CREATE_TITLE',
      labelKey: 'DATA_MODEL.NODE.NAME_LABEL',
      validators: dataModelNodeNameValidators(existingNames),
    });
  }

  openCreateDataTypeDialog(existingNames: string[]): Observable<string | null> {
    return this.dialogService.openInputDialog({
      titleKey: 'DATA_MODEL.DATA_TYPE.CREATE_TITLE',
      labelKey: 'DATA_MODEL.DATA_TYPE.NAME_LABEL',
      validators: dataModelDataTypeNameValidators(existingNames),
    });
  }

  openCreationErrorDialog(): void {
    this.dialogService.openErrorDialog('DATA_MODEL.CREATION_ERROR_TITLE', 'GENERIC.ERROR_LABEL');
  }

  openFieldFormDialog(existingFieldNames: string[], field?: DataModelField): Observable<DataModelNodeFieldFormValue | null> {
    const data: DataModelNodeFieldFormDialogData = {
      field: field ?? null,
      dataTypes: this.store.dataTypes(),
      existingFieldNames,
    };

    return this.matDialog
      .open<DataModelNodeFieldFormDialogComponent, DataModelNodeFieldFormDialogData, DataModelNodeFieldFormValue>(
        DataModelNodeFieldFormDialogComponent, { data, restoreFocus: `#${NODE_FIELD_ADD_BUTTON_ID}` },
      )
      .afterClosed()
      .pipe(map(result => result ?? null));
  }

  openEdgeFieldFormDialog(existingFieldNames: string[], field: DataModelEdgeField): Observable<DataModelEdgeField | null> {
    const data: DataModelEdgeFieldFormDialogData = { field, existingFieldNames };

    return this.matDialog
      .open(DataModelEdgeFieldFormDialogComponent, { data, restoreFocus: `#${NODE_FIELD_ADD_BUTTON_ID}` })
      .afterClosed()
      .pipe(map(result => result ?? null));
  }

  openRenameUnifiedFieldDialog(name: string, existingFieldNames: string[]): Observable<string | null> {
    return this.dialogService.openInputDialog({
      titleKey: 'DATA_MODEL.NODE.FIELDS_TABLE.RENAME_UNIFIED_FIELD',
      labelKey: 'DATA_MODEL.NODE.FIELD_PROPERTIES.NAME',
      initialValue: name,
      validators: dataModelFieldNameValidators(existingFieldNames),
    });
  }

  openRenameConstraintDialog({ customName, generatedName }: DataModelConstraint, existingNames: string[]): Observable<string | null> {
    return this.dialogService.openInputDialog({
      titleKey: 'DATA_MODEL.NODE.CONSTRAINTS_TABLE.RENAME_CONSTRAINT',
      labelKey: 'DATA_MODEL.NODE.CONSTRAINT_PROPERTIES.NAME',
      placeholder: generatedName ?? '',
      initialValue: customName ?? '',
      validators: dataModelConstraintNameValidators(existingNames),
    });
  }

  openDeleteNodeConfirmationDialog(): Observable<boolean | null> {
    return this.dialogService.openConfirmationDialog(
      'DATA_MODEL.NODE.DELETE_TITLE',
      'DATA_MODEL.NODE.DELETE_DESCRIPTION',
      'danger',
    );
  }

  openDeleteEdgeConfirmationDialog(): Observable<boolean | null> {
    return this.dialogService.openConfirmationDialog(
      'DATA_MODEL.EDGE.DELETE_TITLE',
      'DATA_MODEL.EDGE.DELETE_DESCRIPTION',
      'danger',
    );
  }

  openDeleteFieldConfirmationDialog(): Observable<boolean | null> {
    return this.dialogService.openConfirmationDialog(
      'DATA_MODEL.NODE.DELETE_FIELD_TITLE',
      'DATA_MODEL.NODE.DELETE_FIELD_DESCRIPTION',
      'danger',
      { restoreFocus: `#${NODE_FIELD_ADD_BUTTON_ID}` },
    );
  }

  openDeleteConstraintConfirmationDialog(): Observable<boolean | null> {
    return this.dialogService.openConfirmationDialog(
      'DATA_MODEL.NODE.DELETE_CONSTRAINT_TITLE',
      'DATA_MODEL.NODE.DELETE_CONSTRAINT_DESCRIPTION',
      'danger',
      { restoreFocus: true },
    );
  }
}
