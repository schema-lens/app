import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { DataModelEditor } from '../data-model-editor/data-model-editor.component';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable, tap } from 'rxjs';
import { DataModelModification } from '../../models/data-model.model';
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
import { DataModelStore } from '../../data-model.store';
import { DataModelEdgeCycleService } from '../../services/data-model-edge-cycle.service';
import { SectionHeaderComponent } from '../../../shared/components/section-header/section-header.component';
import { TranslatePipe } from '../../../core/translate/translate.pipe';
import { GO_TO_NODE_HANDLER } from '../../services/data-model-go-to-node-handler.service';
import { dataModelCommentValidators } from '../../validators/data-model-comment.validators';
import { FormatGenericValidationErrorsPipe } from '../../../shared/pipes/format-generic-validation-errors.pipe';

function setControlEnabled(control: AbstractControl, enabled: boolean): void {
  if (enabled) {
    control.enable({ emitEvent: false });
  } else {
    control.disable({ emitEvent: false });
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
    SectionHeaderComponent,
    FormatGenericValidationErrorsPipe,
    TranslatePipe,
  ],
})
export class DataModelEdgeEditorComponent implements DataModelEditor {
  edge = input.required<DataModelEdge>();
  compact = input<boolean>(false);

  private store = inject(DataModelStore);
  private fb = inject(FormBuilder);
  private cycleService = inject(DataModelEdgeCycleService);
  private goToNodeHandler = inject(GO_TO_NODE_HANDLER);

  readonly form = this.fb.nonNullable.group({
    type: this.fb.nonNullable.control<DataModelEdgeType>('1:N', [Validators.required]),
    isMandatory: this.fb.nonNullable.control<boolean>(false),
    isIdentifying: this.fb.nonNullable.control<boolean>(false),
    comment: this.fb.nonNullable.control('', dataModelCommentValidators()),
  });

  edgeModified = false;

  private persistedProperties = computed(() => {
    const { modelId, edgeId, type, isMandatory, isIdentifying, comment } = this.edge();
    return { modelId, edgeId, type, isMandatory, isIdentifying, comment };
  }, { equal: deepEqual });

  private fromNodeId = computed(() => this.edge().fromNodeId);
  private toNodeId = computed(() => this.edge().toNodeId);
  fromNodeName = computed(() => this.store.nodes().find(n => n.nodeId === this.fromNodeId())?.name ?? '');
  toNodeName = computed(() => this.store.nodes().find(n => n.nodeId === this.toNodeId())?.name ?? '');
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

  constructor() {
    effect(() => {
      const { type, isMandatory, isIdentifying, comment } = this.persistedProperties();
      this.form.reset({ type, isMandatory, isIdentifying, comment: comment ?? '' });

      this.edgeModified = false;
    });

    effect(() => {
      const { type, isIdentifying, isMandatory, comment } = this.form.controls;

      if (this.disabled()) {
        this.form.disable({ emitEvent: false });
        return;
      }

      type.enable({ emitEvent: false });
      comment.enable({ emitEvent: false });
      setControlEnabled(isIdentifying, !this.cannotEnableIdentifying());
      setControlEnabled(isMandatory, !this.isIdentifyingValue() && !this.isSelfRelationship());
    });

    this.form.controls.isIdentifying.valueChanges.pipe(takeUntilDestroyed()).subscribe(isIdentifying => {
      const selfRelationship = this.isSelfRelationship();

      if (isIdentifying || selfRelationship) {
        this.form.controls.isMandatory.setValue(!selfRelationship, { emitEvent: false });
      }
    });

    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => (this.edgeModified = true));
  }

  setDisabled(disabled: boolean): void {
    this.disabled.set(disabled);
  }

  save(): Observable<DataModelModification> | null {
    if (!this.edgeModified) {
      return null;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return null;
    }

    const { type, isMandatory, isIdentifying, comment } = this.form.getRawValue();
    const updated: DataModelEdge = { ...this.edge(), type, isMandatory, isIdentifying, comment };

    return this.store.updateEdge(updated).pipe(tap(() => (this.edgeModified = false)));
  }

  goToNode(nodeId: number): void {
    this.goToNodeHandler.goToNode(nodeId);
  }
}
