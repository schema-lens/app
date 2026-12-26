import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { deepEqual } from 'fast-equals';
import {
  DataModelNodeFieldsTableComponent,
  UnifyFieldsRequest,
} from '../data-model-node-fields-table/data-model-node-fields-table.component';
import {
  DataModelNodeConstraintsTableComponent,
} from '../data-model-node-constraints-table/data-model-node-constraints-table.component';
import {
  DataModelEdgeFieldEdit,
  DataModelField,
  DataModelNode,
  DataModelUnifiedFieldInput,
} from '../../models/data-model-node.model';
import {
  DirectResolvedField,
  EdgeResolvedField,
  inheritedMembers,
  InheritedResolvedField,
  ResolvedField,
  UnifiedResolvedField,
} from '../../models/resolved-field.model';
import { DataModelEdge } from '../../models/data-model-edge.model';
import { DataModelConstraint } from '../../models/data-model-constraint.model';
import { DataModelNodeFieldResolver } from '../../services/data-model-node-field.resolver';
import { filter, finalize, Observable, tap } from 'rxjs';
import { DataModelStore } from '../../data-model.store';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconButton } from '@angular/material/button';
import { MatTooltip } from '@angular/material/tooltip';
import { MatIcon } from '@angular/material/icon';
import { DataModelDialogService, NODE_FIELD_ADD_BUTTON_ID } from '../../services/data-model-dialog.service';
import { SectionComponent } from '../../../shared/components/section/section.component';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { DataModelEditor } from '../data-model-editor/data-model-editor.component';
import { DataModelModification } from '../../models/data-model.model';
import { dataModelNodeNameValidators } from '../../validators/data-model-name.validators';
import { dataModelCommentValidators } from '../../validators/data-model-comment.validators';
import { FormatGenericValidationErrorsPipe } from '../../../shared/pipes/format-generic-validation-errors.pipe';
import { GO_TO_EDGE_HANDLER } from '../../services/data-model-go-to-edge-handler.service';

const PLACEHOLDER_CONSTRAINTS: DataModelConstraint[] = [
  { constraintId: 1, name: 'PK_EMPLOYEE', type: 'PRIMARY_KEY', fieldNames: ['ID'] },
  { constraintId: 2, name: 'FK_EMPLOYEE_DEPARTMENT', type: 'FOREIGN_KEY', fieldNames: ['DEPARTMENT_ID'] },
  { constraintId: 3, name: 'UQ_EMPLOYEE_NAME', type: 'UNIQUE', fieldNames: ['FIRST_NAME', 'LAST_NAME'] },
  { constraintId: 4, name: 'CK_EMPLOYEE_SALARY', type: 'CHECK', fieldNames: ['SALARY'] },
];

@Component({
  selector: 'app-data-model-node-editor',
  templateUrl: './data-model-node-editor.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatFormField,
    MatLabel,
    MatInput,
    MatError,
    DataModelNodeFieldsTableComponent,
    DataModelNodeConstraintsTableComponent,
    MatIconButton,
    MatTooltip,
    MatIcon,
    SectionComponent,
    FormatGenericValidationErrorsPipe,
    TranslatePipe,
  ],
})
export class DataModelNodeEditorComponent implements DataModelEditor {
  node = input.required<DataModelNode>();
  compact = input<boolean>(false);
  protected readonly addFieldButtonId = NODE_FIELD_ADD_BUTTON_ID;
  private readonly addFieldButton = viewChild.required(MatIconButton);

  store = inject(DataModelStore);
  private goToEdgeHandler = inject(GO_TO_EDGE_HANDLER);
  private fieldResolver = inject(DataModelNodeFieldResolver);
  private fb = inject(FormBuilder);
  private modelDialogService = inject(DataModelDialogService);
  private destroyRef = inject(DestroyRef);

  form = this.fb.nonNullable.group({
    name: this.fb.nonNullable.control('', []),
    comment: this.fb.nonNullable.control('', dataModelCommentValidators()),
  });

  private persistedProperties = computed(() => {
    const { nodeId, name, comment } = this.node();
    return { nodeId, name, comment };
  }, { equal: deepEqual });

  private readonly persistedFields = computed(() => {
    const node = this.node();
    return { nodeId: node.nodeId, fields: this.fieldResolver.resolveFields(node) };
  }, {
    equal: (previous, current) => previous.nodeId === current.nodeId && sameResolvedFields(previous.fields, current.fields),
  });

  private readonly fieldDraft = linkedSignal(() => ({ fields: this.persistedFields().fields, modified: false }));
  fields = computed(() => this.fieldDraft().fields);
  constraints = linkedSignal({
    source: () => this.node().nodeId,
    computation: () => PLACEHOLDER_CONSTRAINTS,
  });

  private propertiesModified = false;
  private saving = false;

  constructor() {
    effect(() => {
      const node = this.node();
      const existingNames = this.store.nodes()
        .filter(existingNode => existingNode.nodeId !== node.nodeId)
        .map(existingNode => existingNode.name);

      this.form.controls.name.setValidators(dataModelNodeNameValidators(existingNames));
      this.form.controls.name.updateValueAndValidity({ emitEvent: false });
    });

    effect(() => {
      const { name, comment } = this.persistedProperties();
      this.form.reset({ name, comment: comment ?? '' });
      this.propertiesModified = false;
    });

    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => (this.propertiesModified = true));
  }

  setFields(fields: ResolvedField[]): void {
    this.fieldDraft.set({ fields, modified: true });
  }

  addDirectField(): void {
    const existingNames = this.getExistingFieldNames();

    this.modelDialogService
      .openFieldFormDialog(existingNames)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(field => {
        if (!field) {
          return;
        }

        const fields = this.fields();
        const position = fields.reduce((count, row) => count + (row.source === 'unified' ? row.members.length : 1), 0);
        const newField: DataModelField = { ...field, fieldId: null, position };
        this.setFields([...fields, { source: 'direct', field: newField }]);
      });
  }

  editDirectField(row: DirectResolvedField): void {
    const existingNames = this.getExistingFieldNames(row);

    this.modelDialogService
      .openFieldFormDialog(existingNames, row.field)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(updated => {
        if (updated) {
          this.replaceField(row, { ...row, field: { ...row.field, ...updated } });
        }
      });
  }

  deleteDirectField(row: DirectResolvedField): void {
    this.modelDialogService
      .openDeleteFieldConfirmationDialog()
      .pipe(
        filter(r => !!r),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.replaceField(row));
  }

  editEdgeField(row: EdgeResolvedField): void {
    const existingNames = this.getExistingFieldNames(row);

    this.modelDialogService
      .openEdgeFieldFormDialog(existingNames, row.field)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(updated => {
        if (updated) {
          this.replaceField(row, { ...row, field: { ...row.field, ...updated } });
        }
      });
  }

  unifyFields({ first, second }: UnifyFieldsRequest): void {
    const fields = this.fields();

    if (this.saving || first.field.sourceNodeFieldId !== second.field.sourceNodeFieldId) {
      return;
    }

    const orderedRows = fields.filter((row): row is InheritedResolvedField => row === first || row === second);
    if (orderedRows.length !== 2) {
      return;
    }

    const groups = [first, second].filter(row => row.source === 'unified');
    const group = groups.find(row => row.field.fieldId !== null) ?? groups[0];
    const { name, sourceNodeFieldId } = (group ?? first).field;
    const members = orderedRows.flatMap(inheritedMembers);
    const unified = this.fieldResolver.resolveUnifiedField({
      fieldId: group?.field.fieldId ?? null,
      name,
      sourceNodeFieldId,
      position: orderedRows[0].field.position,
    }, members);

    const [keep, remove] = orderedRows;
    const updated = fields.filter(row => row !== remove).map(row => row === keep ? unified : row);
    this.addFieldButton().focus();
    this.setFields(updated);
  }

  renameUnifiedField(field: UnifiedResolvedField): void {
    if (this.saving || !this.fields().includes(field)) {
      return;
    }

    this.addFieldButton().focus();
    this.modelDialogService
      .openRenameUnifiedFieldDialog(field.field.name, this.getExistingFieldNames(field))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(name => {
        if (name !== null && name !== field.field.name) {
          this.replaceField(field, { ...field, field: { ...field.field, name } });
        }
      });
  }

  splitField(field: UnifiedResolvedField): void {
    if (this.saving || !this.fields().includes(field)) {
      return;
    }

    this.addFieldButton().focus();
    this.replaceField(field, ...field.members);
  }

  renameConstraint(constraint: DataModelConstraint): void {
    const existingNames = this.constraints().filter(row => row !== constraint).map(row => row.name);

    this.modelDialogService
      .openRenameConstraintDialog(constraint.name, existingNames)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(name => {
        if (name !== null) {
          this.constraints.update(rows => rows.map(row => row === constraint ? { ...row, name } : row));
        }
      });
  }

  deleteConstraint(constraint: DataModelConstraint): void {
    this.modelDialogService
      .openDeleteConstraintConfirmationDialog()
      .pipe(
        filter(r => !!r),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.constraints.update(rows => rows.filter(row => row !== constraint)));
  }

  goToEdge(edge: DataModelEdge): void {
    this.goToEdgeHandler.goToEdge(edge);
  }

  setDisabled(disabled: boolean): void {
    if (disabled) {
      this.form.disable({ emitEvent: false });
    } else {
      this.form.enable({ emitEvent: false });
    }
  }

  save(): Observable<DataModelModification> | null {
    if (this.saving || (!this.propertiesModified && !this.fieldDraft().modified)) {
      return null;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return null;
    }

    const { name, comment } = this.form.getRawValue();
    const fields: DataModelField[] = [];
    const edgeFields: DataModelEdgeFieldEdit[] = [];
    const unifiedFields: DataModelUnifiedFieldInput[] = [];

    let position = 0;
    for (const row of this.fields()) {
      if (row.source === 'direct') {
        fields.push({ ...row.field, position: position++ });
        continue;
      }

      const members = inheritedMembers(row);
      if (row.source === 'unified') {
        const memberFieldIds = members.map(member => member.field.fieldId);
        const { fieldId, sourceNodeFieldId, name } = row.field;
        unifiedFields.push({ fieldId, sourceNodeFieldId, name, memberFieldIds, position });
      }

      for (const { field: { fieldId, name } } of members) {
        edgeFields.push({ fieldId, name, position: position++ });
      }
    }

    const { nodeId, primaryKeyName } = this.node();
    this.saving = true;

    return this.store.updateNodeDefinition({
      nodeId: nodeId ?? -1,
      name,
      comment,
      primaryKeyName,
      fields,
      edgeFields,
      unifiedFields,
    }).pipe(
      tap(() => {
        this.propertiesModified = false;
        this.fieldDraft.update(draft => ({ ...draft, modified: false }));
      }),
      finalize(() => this.saving = false),
    );
  }

  private replaceField(original: ResolvedField, ...replacements: ResolvedField[]): void {
    const fields = this.fields();
    if (fields.includes(original)) {
      this.setFields(fields.flatMap(row => row === original ? replacements : [row]));
    }
  }

  private getExistingFieldNames(exclude?: ResolvedField): string[] {
    return this.fields().filter(row => row !== exclude).flatMap(row =>
      row.source === 'unified' ? [row.field.name, ...row.members.map(member => member.field.name)] : [row.field.name],
    );
  }
}

function sameResolvedFields(previous: ResolvedField[], current: ResolvedField[]): boolean {
  return previous.length === current.length && previous.every((row, index) => {
    const next = current[index];
    if (row.source !== next.source || !deepEqual(row.field, next.field)) {
      return false;
    }

    if (row.source === 'unified' && next.source === 'unified') {
      return sameResolvedFields(row.members, next.members);
    }

    return row.source !== 'edge' || (next.source === 'edge' && row.edge.edgeId === next.edge.edgeId);
  });
}
