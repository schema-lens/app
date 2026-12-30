import { parseDataModelPage } from './data-model-edit-session.model';

describe('parseDataModelPage', () => {
  it.each([
    ['/model/3', 'PROPERTIES', null],
    ['/model/3/logical/properties', 'PROPERTIES', null],
    ['/model/3/logical/domain/7', 'DATA_TYPE', 7],
    ['/model/3/oracle/data-type/7', 'DATA_TYPE', 7],
    ['/model/3/logical/entity/8', 'NODE', 8],
    ['/model/3/oracle/table/8?x=1', 'NODE', 8],
    ['/model/3/oracle/relationship/9', 'EDGE', 9],
    ['/modeler/3/logical/5', 'DIAGRAM', 5],
    ['/modeler/3/oracle/5#top', 'DIAGRAM', 5],
  ])('should recognize %s', (url, type, id) => {
    expect(parseDataModelPage(url)).toEqual({ modelId: 3, location: { type, id } });
  });

  it.each(['/model', '/model/create', '/project/3', '/', '/login'])('should not find a model at %s', url => {
    expect(parseDataModelPage(url)).toBeNull();
  });
});
