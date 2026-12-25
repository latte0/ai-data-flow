import { ChangeTracker } from './changed-columns';

describe('ChangeTracker', () => {
  const columns = { label: 'a', evidence: null as string | null, metadata: { x: 1 } as object };

  it('読み込み時から変わった列だけを返す', () => {
    const tracker = new ChangeTracker<object, typeof columns>();
    const entity = {};
    tracker.loaded(entity, columns);
    expect(tracker.changed(entity, { ...columns, evidence: '根拠' })).toEqual({ evidence: '根拠' });
  });

  it('JSON 列は中身で比べる（同じ内容なら変更なし）', () => {
    const tracker = new ChangeTracker<object, typeof columns>();
    const entity = {};
    tracker.loaded(entity, columns);
    expect(tracker.changed(entity, { ...columns, metadata: { x: 1 } })).toEqual({});
    expect(tracker.changed(entity, { ...columns, metadata: { x: 2 } })).toEqual({ metadata: { x: 2 } });
  });

  it('読み込んでいない（新規の）エンティティは null', () => {
    expect(new ChangeTracker<object, typeof columns>().changed({}, columns)).toBeNull();
  });
});
