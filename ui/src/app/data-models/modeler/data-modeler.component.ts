import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  Injector,
  input,
  viewChild,
} from '@angular/core';
import { LayoutContentWithSidebarComponent } from '../../core/layouts/layout-content-with-sidebar.component';
import { ContentCardComponent } from '../../shared/components/content-card/content-card.component';
import { LayoutHeaderAndContentComponent } from '../../core/layouts/layout-header-and-content.component';
import { DataModelerActionsComponent } from './actions/data-modeler-actions.component';
import { FullscreenDirective } from '../../core/directives/fullscreen.directive';
import { DataModelerPropertiesHostComponent } from './properties/data-modeler-properties-host.component';
import { SchemaDiagramComponent } from '../../diagrams/schema/schema-diagram.component';
import { BlockExitDirective } from '../../core/directives/block-exit.directive';
import { SchemaDiagramConnectNodes } from '../../diagrams/schema/model/schema-diagram-connect-nodes.model';
import { MatProgressBar } from '@angular/material/progress-bar';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { catchError, defer, filter, from, map, merge, mergeMap, NEVER, Observable, of, switchMap, tap } from 'rxjs';
import { AlertComponent } from '../../shared/components/alert/alert.component';
import { DataModelerState } from './data-modeler.state';
import { DataModelerDiagramState } from './data-modeler-diagram.state';
import { DataModelStore } from '../data-model.store';
import { DataModelEditSessionService } from '../edit-session/data-model-edit-session.service';
import { DataModelEditStatusComponent } from '../edit-session/data-model-edit-status.component';
import { TranslatePipe } from '../../core/translate/translate.pipe';
import { DataModelerStateModule } from './data-modeler-state.module';
import { DataModelerDialogService } from './data-modeler-dialog.service';
import { DataModelEdge } from '../models/data-model-edge.model';
import { DataModelContextState } from '../data-model-context.state';
import { mapContextToDataModelDiagramType, mapDataModelDiagramTypeToContext } from '../models/data-model-diagram.model';
import { InputDeviceService } from '../../core/services/input-device.service';

@Component({
  selector: 'app-data-modeler',
  templateUrl: './data-modeler.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DataModelerStateModule,
    LayoutContentWithSidebarComponent,
    ContentCardComponent,
    LayoutHeaderAndContentComponent,
    DataModelerActionsComponent,
    DataModelEditStatusComponent,
    FullscreenDirective,
    DataModelerPropertiesHostComponent,
    SchemaDiagramComponent,
    BlockExitDirective,
    MatProgressBar,
    RouterLink,
    MatIconButton,
    MatIcon,
    AlertComponent,
    TranslatePipe,
  ],
})
export class DataModelerComponent {
  dataModelId = input.required<string>();
  diagramId = input.required<string>();

  store = inject(DataModelStore);
  state = inject(DataModelerState);
  diagramState = inject(DataModelerDiagramState);
  session = inject(DataModelEditSessionService);
  private contextState = inject(DataModelContextState);
  private dialogs = inject(DataModelerDialogService);
  private destroyRef = inject(DestroyRef);
  private injector = inject(Injector);
  private router = inject(Router);
  private diagram = viewChild(SchemaDiagramComponent);

  backNavigationCommand = computed(() => ['/model', this.dataModelId(), this.contextState.context()]);

  constructor() {
    this.notifyUserOfUnsupportedInputDevice();
    this.disableConnectModeWhenViewing();
    this.saveLayoutBeforeSessionEnds();

    const ids = computed(() => [+this.dataModelId(), +this.diagramId()] as const);

    merge(
      toObservable(ids).pipe(
        switchMap(([dataModelId, diagramId]) =>
          isNaN(dataModelId) || isNaN(diagramId) ? this.redirectTo404() : this.session.open(dataModelId),
        ),
      ),
      this.session.ended$.pipe(map(() => true)),
    )
      .pipe(
        switchMap(forceReload => {
          const [dataModelId, diagramId] = ids();

          return this.store.loadModel(dataModelId, forceReload).pipe(
            switchMap(model => (model ? this.store.loadDiagram(diagramId) : this.redirectTo404())),
            mergeMap(diagram => {
              if (!diagram) {
                return this.redirectTo404();
              }

              const switchToCorrectContext$ =
                diagram.type !== mapContextToDataModelDiagramType(this.contextState.context())
                  ? from(this.contextState.switchToContext(mapDataModelDiagramTypeToContext(diagram.type)))
                  : of(false);

              return switchToCorrectContext$.pipe(map(() => diagram));
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(diagram =>
        afterNextRender(
          {
            mixedReadWrite: () => {
              this.diagramState.initDiagram(diagram);
              this.state.clearCurrentSelection();
              afterNextRender(() => this.diagram()?.diagramHost().fitDiagram(), { injector: this.injector });
            },
          },
          { injector: this.injector },
        ),
      );
  }

  private notifyUserOfUnsupportedInputDevice(): void {
    const inputDevice = inject(InputDeviceService);

    effect(() => {
      if (this.diagramState.activeDiagram() && inputDevice.isTouchPrimary()) {
        this.state.disableConnectMode();
        this.dialogs.openTouchNotSupportedWarning();
      }
    });
  }

  private disableConnectModeWhenViewing(): void {
    effect(() => {
      if (!this.session.canEdit()) {
        this.state.disableConnectMode();
      }
    });
  }

  private saveLayoutBeforeSessionEnds(): void {
    const save = () => this.saveUnsavedPositions();
    this.session.saveBeforeEnd = save;

    this.destroyRef.onDestroy(() => {
      if (this.session.saveBeforeEnd === save) {
        this.session.saveBeforeEnd = null;
      }
    });
  }

  onConnectNodes({ from, to }: SchemaDiagramConnectNodes): void {
    this.state.disableConnectMode();

    const edge: DataModelEdge = {
      edgeId: null,
      modelId: this.store.dataModelId,
      fromNodeId: from.id,
      toNodeId: to.id,
      type: '1:N',
      isMandatory: false,
      isIdentifying: false,
      comment: null,
      fields: [],
    };

    this.state
      .withLoading(this.store.createEdge(edge))
      .pipe(
        tap(modification => this.diagramState.applyModification(modification)),
        catchError(() => {
          this.dialogs.openCreationErrorDialog();
          return of(null);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  onDeletePressed(): void {
    const selection = this.state.currentSelection();

    if (!selection || !this.session.canEdit()) {
      return;
    }

    if (selection.type === 'node') {
      this.deleteNode(selection.node.id);
    } else {
      this.deleteEdge(selection.edge.id);
    }
  }

  private deleteNode(nodeId: number): void {
    this.dialogs
      .openDeleteNodeConfirmation()
      .pipe(
        filter(result => result !== null),
        mergeMap(({ deleteFromModel }) => {
          if (!deleteFromModel) {
            this.diagramState.removeNodeFromDiagram(nodeId);
            return of(null);
          }

          return this.state.withLoading(this.store.deleteNode(nodeId)).pipe(
            tap(modification => this.diagramState.applyModification(modification)),
            catchError(() => {
              this.dialogs.openDeleteNodeErrorDialog();
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  private deleteEdge(edgeId: number): void {
    this.dialogs
      .openDeleteEdgeConfirmation()
      .pipe(
        filter(result => result === true),
        mergeMap(() =>
          this.state.withLoading(this.store.deleteEdge(edgeId)).pipe(
            tap(modification => this.diagramState.applyModification(modification)),
            catchError(() => {
              this.dialogs.openDeleteEdgeErrorDialog();
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  savePositions(): void {
    this.saveUnsavedPositions()
      .pipe(
        catchError(() => {
          this.dialogs.openSavePositionsErrorDialog();
          return of(null);
        }),
        filter(result => result !== null),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  private saveUnsavedPositions(): Observable<unknown> {
    const diagram = this.diagram();

    return diagram && this.diagramState.hasUnsavedPositions() && this.session.canEdit()
      ? this.diagramState.savePositions(diagram.snapshotDiagramPositions())
      : of(null);
  }

  private redirectTo404(): Observable<never> {
    return defer(() => this.router.navigate(['/404'])).pipe(mergeMap(() => NEVER));
  }
}
