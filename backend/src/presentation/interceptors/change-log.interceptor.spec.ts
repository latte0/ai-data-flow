import { resolveEntity } from './change-log.interceptor';

const id = '551e1e80-15b2-4fa5-a536-1f11a1051c55';

describe('resolveEntity（変更履歴の対象）', () => {
  it.each([
    [['tasks', id, 'comments'], 'comments'],
    [['projects', id, 'page-screenshots', 'link'], 'page-screenshots'],
    [['gap-items', id, 'resolve'], 'gap-items'],
    [['roles', 'project', id, 'order'], 'roles'],
    [['tables', 'import', 'csv'], 'tables'],
    [['projects', id, 'import'], 'projects'],
    [['business-flows', id, 'restore'], 'restore'],
    // ナレッジ系の id は cuid
    [['knowledge-nodes', 'cmjk3x9ab0001qwertyuiop12', 'merge'], 'knowledge-nodes'],
    [['knowledge-documents', 'cmjk3x9ab0001qwertyuiop12'], 'knowledge-documents'],
  ])('%j → %s', (segments, expected) => {
    expect(resolveEntity(segments)).toBe(expected);
  });
});
