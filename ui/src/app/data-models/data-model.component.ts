import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { LayoutContentWithSidebarComponent } from '../core/layouts/layout-content-with-sidebar.component';
import { ContentCardComponent } from '../shared/components/content-card/content-card.component';
import { DataModelNavComponent } from './components/data-model-nav/data-model-nav.component';
import { Router, RouterOutlet } from '@angular/router';
import { map, merge, switchMap, tap } from 'rxjs';
import { ProgressSpinnerComponent } from '../shared/components/progress-spinner/progress-spinner.component';
import { AlertComponent } from '../shared/components/alert/alert.component';
import { TranslatePipe } from '../core/translate/translate.pipe';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { DataModelStore } from './data-model.store';
import { DataModelEditSessionService } from './edit-session/data-model-edit-session.service';
import { DataModelEditStatusComponent } from './edit-session/data-model-edit-status.component';
import {
  GO_TO_NODE_HANDLER,
  DefaultDataModelGoToNodeHandler,
} from './services/data-model-go-to-node-handler.service';
import {
  GO_TO_EDGE_HANDLER,
  UnsupportedDataModelGoToEdgeHandler,
} from './services/data-model-go-to-edge-handler.service';

@Component({
  selector: 'app-data-model',
  templateUrl: './data-model.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    LayoutContentWithSidebarComponent,
    ContentCardComponent,
    DataModelNavComponent,
    DataModelEditStatusComponent,
    RouterOutlet,
    ProgressSpinnerComponent,
    AlertComponent,
    TranslatePipe,
  ],
  providers: [
    { provide: GO_TO_NODE_HANDLER, useClass: DefaultDataModelGoToNodeHandler },
    { provide: GO_TO_EDGE_HANDLER, useClass: UnsupportedDataModelGoToEdgeHandler },
  ]
})
export class DataModelComponent {
  dataModelId = input.required<string>();

  numericDataModelId = computed<number>(() => {
    const id = +this.dataModelId();

    if (!isNaN(id)) {
      return id;
    }

    this.redirectTo404();
    return -1;
  });

  store = inject(DataModelStore);
  private router = inject(Router);

  constructor() {
    const session = inject(DataModelEditSessionService);

    merge(
      toObservable(this.numericDataModelId).pipe(map(id => this.store.openModel(id, session.open(id)))),
      session.ended$.pipe(map(() => this.store.loadModel(this.numericDataModelId(), true))),
    ).pipe(
      switchMap(model$ => model$),
      tap(model => {
        if (model === null) {
          this.redirectTo404();
        }
      }),
      takeUntilDestroyed(),
    ).subscribe();
  }

  private async redirectTo404(): Promise<void> {
    await this.router.navigate(['/404']);
  }
}
