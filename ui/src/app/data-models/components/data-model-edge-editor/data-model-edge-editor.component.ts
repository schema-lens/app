import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { DataModelEditor } from '../data-model-editor/data-model-editor.component';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { map, Observable, tap } from 'rxjs';
import { DataModelModification } from '../../models/data-model.model';
import { otherConstraintNames } from '../../models/data-model-constraint.model';
import { DataModelEdge, DataModelEdgeType } from '../../models/data-model-edge.model';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatError, MatFormField, MatInput, MatLabel } from '@angular/material/input';
import { MatOption } from '@angular/material/core';
import { MatSelect } from '@angular/material/select';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { deepEqual } from 'fast-equals';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { DataModelContextState } from '../../data-model-context.state';
import { DataModelStore } from '../../data-model.store';
import { DataModelEdgeCycleService } from '../../services/data-model-edge-cycle.service';
import { DataModelNodeConstraintResolver } from '../../services/data-model-node-constraint.resolver';
import { SectionComponent } from '../../../shared/components/section/section.component';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { GO_TO_NODE_HANDLER } from '../../services/data-model-go-to-node-handler.service';
import { dataModelCommentValidators } from '../../validators/data-model-comment.validators';
import { dataModelConstraintNameValidators } from '../../validators/data-model-name.validators';
import { FormatGenericValidationErrorsPipe } from '../../../shared/pipes/format-generic-validation-errors.pipe';

function setControlEnabled(control: AbstractControl, enabled: boolean): void {
  if (enabled) {
    control.enable({ onlySelf: true, emitEvent: false });
  } else {
    control.disable({ onlySelf: true, emitEvent: false });
  }
}

@Component({
  selector: 'app-data-model-edge-editor',
  templateUrl: './data-model-edge-editor.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatCheckbox,
    MatError,
    MatFormField,
    MatIcon,
    MatIconButton,
    MatInput,
    MatLabel,
    MatOption,
    MatSelect,
    MatTooltip,
    ReactiveFormsModule,
    SectionComponent,
    FormatGenericValidationErrorsPipe,
    TranslatePipe,
  ],
})
export class DataModelEdgeEditorComponent implements DataModelEditor {
  edge = input.required<DataModelEdge>();
  compact = input<boolean>(false);

  private store = inject(DataModelStore);
  private contextState = inject(DataModelContextState);
  private fb = inject(FormBuilder);
  private cycleService = inject(DataModelEdgeCycleService);
  private goToNodeHandler = inject(GO_TO_NODE_HANDLER);
  private constraintResolver = inject(DataModelNodeConstraintResolver);

  readonly form = this.fb.nonNullable.group({
    type: this.fb.nonNullable.control<DataModelEdgeType>('1:N', [Validators.required]),
    isMandatory: this.fb.nonNullable.control<boolean>(false),
    isIdentifying: this.fb.nonNullable.control<boolean>(false),
    comment: this.fb.nonNullable.control('', dataModelCommentValidators()),
    foreignKeyName: this.fb.nonNullable.control(''),
    uniqueName: this.fb.nonNullable.control(''),
  });

  private persistedProperties = computed(() => {
    const { modelId, edgeId, type, isMandatory, isIdentifying, comment, foreignKeyName, uniqueName } = this.edge();
    return { modelId, edgeId, type, isMandatory, isIdentifying, comment, foreignKeyName, uniqueName };
  }, { equal: deepEqual });

  private fromNodeId = computed(() => this.edge().fromNodeId);
  private toNodeId = computed(() => this.edge().toNodeId);
  fromNodeName = computed(() => this.store.nodes().find(n => n.nodeId === this.fromNodeId())?.name ?? '');
  private toNode = computed(() => this.store.nodes().find(n => n.nodeId === this.toNodeId()));
  toNodeName = computed(() => this.toNode()?.name ?? '');
  isSelfRelationship = computed(() => this.fromNodeId() === this.toNodeId());

  private isIdentifyingValue = toSignal(this.form.controls.isIdentifying.valueChanges, {
    initialValue: this.form.controls.isIdentifying.value,
  });

  identifyingWouldCycle = computed(() => {
    const edge = this.edge();
    const edges = this.store.edges();
    return this.cycleService.wouldIdentifyingCycle(edges, edge.fromNodeId, edge.toNodeId, edge.edgeId);
  });

  cannotEnableIdentifying = computed(() => !this.isIdentifyingValue() && this.identifyingWouldCycle());
  private disabled = signal<boolean>(false);

  private formValue = toSignal(this.form.valueChanges.pipe(map(() => this.getFormValue())), {
    initialValue: this.getFormValue(),
  });

  private constraintProperties = computed(() => {
    const { type, isMandatory, isIdentifying, foreignKeyName, uniqueName } = this.formValue();
    return { type, isMandatory, isIdentifying, foreignKeyName, uniqueName };
  }, { equal: deepEqual });

  private toNodeConstraints = computed(() => {
    const node = this.toNode();
    if (!node) {
      return [];
    }

    const { edgeId } = this.edge();
    const edges = this.store.edges().map(edge => edge.edgeId === edgeId ? { ...edge, ...this.constraintProperties() } : edge);
    return this.constraintResolver.resolveImplicitConstraints(node, edges, this.contextState.dbSystem());
  });

  constraintsExpanded = signal<boolean>(false);
  constraints = computed(() => this.toNodeConstraints().filter(constraint => 'edgeId' in constraint && constraint.edgeId === this.edge().edgeId));

  constructor() {
    effect(() => {
      const { type, isMandatory, isIdentifying, comment, foreignKeyName, uniqueName } = this.persistedProperties();
      this.form.reset({
        type,
        isMandatory,
        isIdentifying,
        comment: comment ?? '',
        foreignKeyName: foreignKeyName ?? '',
        uniqueName: uniqueName ?? '',
      });
    });

    effect(() => {
      const { type, isIdentifying, isMandatory, comment } = this.form.controls;

      if (this.disabled()) {
        this.form.disable({ emitEvent: false });
        return;
      }

      setControlEnabled(type, true);
      setControlEnabled(comment, true);
      setControlEnabled(isIdentifying, !this.cannotEnableIdentifying());
      setControlEnabled(isMandatory, !this.isIdentifyingValue() && !this.isSelfRelationship());
      this.updateConstraintNameControls();
      this.form.updateValueAndValidity();
    });

    this.form.controls.isIdentifying.valueChanges.pipe(takeUntilDestroyed()).subscribe(isIdentifying => {
      const selfRelationship = this.isSelfRelationship();

      if (isIdentifying || selfRelationship) {
        this.form.controls.isMandatory.setValue(!selfRelationship, { emitEvent: false });
      }
    });
  }

  setDisabled(disabled: boolean): void {
    this.disabled.set(disabled);
  }

  save(): Observable<DataModelModification> | null {
    if (!this.form.dirty) {
      return null;
    }

    if (this.form.invalid) {
      const { foreignKeyName, uniqueName } = this.form.controls;
      this.constraintsExpanded.set(foreignKeyName.invalid || uniqueName.invalid);
      this.form.markAllAsTouched();
      return null;
    }

    const updated: DataModelEdge = { ...this.edge(), ...this.getFormValue() };
    return this.store.updateEdge(updated).pipe(tap(() => this.form.markAsPristine()));
  }

  private updateConstraintNameControls(): void {
    const { foreignKeyName, uniqueName } = this.form.controls;
    const saved = this.edge();

    for (const [type, control, savedName] of [
      ['FOREIGN_KEY', foreignKeyName, saved.foreignKeyName],
      ['UNIQUE', uniqueName, saved.uniqueName],
    ] as const) {
      const constraint = this.constraints().find(row => row.type === type);
      // a saved name can start to clash after a table rename or a pattern change, which must not block other edits
      const isSavedName = constraint?.customName === savedName;
      const existingNames = isSavedName ? [] : otherConstraintNames(this.toNodeConstraints(), constraint);

      control.setValidators(dataModelConstraintNameValidators(existingNames));
      setControlEnabled(control, constraint !== undefined);
    }
  }

  private getFormValue() {
    const { foreignKeyName, uniqueName, ...value } = this.form.getRawValue();
    return { ...value, foreignKeyName: foreignKeyName || null, uniqueName: uniqueName || null };
  }

  goToNode(nodeId: number): void {
    this.goToNodeHandler.goToNode(nodeId);
  }
}
