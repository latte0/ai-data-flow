import { liveRoleIdResolver } from './flow-restore.util';

describe('liveRoleIdResolver (restore 時のロール参照の解決)', () => {
  const resolve = liveRoleIdResolver(['r1', 'r2']);

  it('存在するロールはそのまま返す', () => {
    expect(resolve('r1')).toBe('r1');
    expect(resolve('r2')).toBe('r2');
  });

  it('削除済み（存在しない）ロールは null（未割当）にする', () => {
    expect(resolve('deleted-role')).toBeNull();
  });

  it('null / undefined / 空文字は null', () => {
    expect(resolve(null)).toBeNull();
    expect(resolve(undefined)).toBeNull();
    expect(resolve('')).toBeNull();
  });
});
