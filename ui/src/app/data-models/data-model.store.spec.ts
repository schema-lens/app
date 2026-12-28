import { TestBed } from '@angular/core/testing';
import { MockProvider } from 'ng-mocks';
import { NEVER, of, Subject, throwError } from 'rxjs';
import { DataModelStore } from './data-model.store';
import { DataModelDetails } from './models/data-model.model';
import { DataModelDetailsService } from './services/data-model-details.service';
import { DataModelDiagramService } from './services/data-model-diagram.service';
import { DataModelEdgeService } from './services/data-model-edge.service';
import { DataModelNodeService } from './services/data-model-node.service';
import { DataModelService } from './services/data-model.service';
import { DataModelDataTypeService } from './services/data-model-data-type.service';

describe('DataModelStore', () => {
  const details = { nodes: [], edges: [], dataTypes: [], diagrams: [] } as unknown as DataModelDetails;
  const getDataModelDetails = jest.fn(() => of(details));
  let store: DataModelStore;

  beforeEach(() => {
    getDataModelDetails.mockClear();
    TestBed.configureTestingModule({
      providers: [
        DataModelStore,
        MockProvider(DataModelDetailsService, { getDataModelDetails }),
        MockProvider(DataModelService, { loadDataModels: () => of([]) }),
        MockProvider(DataModelDiagramService),
        MockProvider(DataModelEdgeService),
        MockProvider(DataModelNodeService),
        MockProvider(DataModelDataTypeService),
      ],
    });
    store = TestBed.inject(DataModelStore);
  });

  it('should be loading while the edit session of another model is being opened', () => {
    const open$ = new Subject<boolean>();
    store.openModel(3, open$).subscribe();

    // pages of the model would otherwise be rendered without it and redirect away
    expect(store.loading()).toBe(true);
    expect(getDataModelDetails).not.toHaveBeenCalled();

    open$.next(true);
    open$.complete();
    expect(store.loading()).toBe(false);
    expect(store.model()).toBe(details);
    expect(store.dataModelId).toBe(3);
  });

  it('should keep showing an already loaded model that does not have to be reloaded', () => {
    store.openModel(3, of(true)).subscribe();
    store.openModel(3, NEVER).subscribe();
    expect(store.loading()).toBe(false);

    store.openModel(3, of(false)).subscribe();
    expect(getDataModelDetails).toHaveBeenCalledTimes(1);
  });

  it('should load the model again when it has to be reloaded', () => {
    store.openModel(3, of(true)).subscribe();
    store.openModel(3, of(true)).subscribe();
    expect(getDataModelDetails).toHaveBeenCalledTimes(2);
  });

  it('should stop loading when opening is cancelled', () => {
    store.openModel(3, NEVER).subscribe().unsubscribe();
    expect(store.loading()).toBe(false);
  });

  it('should not keep a model that could not be loaded', () => {
    store.openModel(3, of(true)).subscribe();
    getDataModelDetails.mockReturnValueOnce(throwError(() => new Error('failed')));
    store.loadModel(3, true).subscribe({ error: () => undefined });
    expect(store.model()).toBeNull();
    expect(store.error()).not.toBeNull();
    expect(store.dataModelId).toBe(-1);
  });
});
