import { describe, it, expect, beforeEach, vi } from 'vitest';
import { loadHiddenRoleIds, saveHiddenRoleIds, visibleRolesOf } from './hidden-roles';

const role = (id: string) => ({ id, name: id });

describe('hidden-roles（非表示にしたロールの記憶）', () => {
  beforeEach(() => localStorage.clear());

  it('隠したロールだけを覚え、あとから作られたロールは表示される', () => {
    saveHiddenRoleIds('f1', ['b']);
    const hidden = loadHiddenRoleIds('f1');
    expect(hidden).toEqual(['b']);
    expect(visibleRolesOf([role('a'), role('b'), role('new')], hidden!).map((r) => r.id)).toEqual([
      'a',
      'new',
    ]);
  });

  it('フローごとに別々に覚え、まだ選んでいないフローは null', () => {
    saveHiddenRoleIds('f1', ['b']);
    expect(loadHiddenRoleIds('f2')).toBeNull();
  });

  it('「すべて表示」を選んだことも覚える（選んでいない状態と区別する）', () => {
    saveHiddenRoleIds('f1', []);
    expect(loadHiddenRoleIds('f1')).toEqual([]);
  });

  it('null を保存すると、選んでいない状態に戻る', () => {
    saveHiddenRoleIds('f1', ['b']);
    saveHiddenRoleIds('f1', null);
    expect(loadHiddenRoleIds('f1')).toBeNull();
  });

  it('隠したロールでも、工程があれば表示する（工程が未割当に見えないように）', () => {
    expect(visibleRolesOf([role('a'), role('b'), role('c')], ['b', 'c'], ['c']).map((r) => r.id)).toEqual([
      'a',
      'c',
    ]);
  });

  it('以前の「表示するロール」の保存値は読まない', () => {
    localStorage.setItem('flow-roles-f1', JSON.stringify(['a']));
    expect(loadHiddenRoleIds('f1')).toBeNull();
  });

  it('壊れた保存値や localStorage が使えない環境でも落ちない', () => {
    localStorage.setItem('flow-hidden-roles-f1', '{oops');
    expect(loadHiddenRoleIds('f1')).toBeNull();
    localStorage.setItem('flow-hidden-roles-f1', JSON.stringify({ a: 1 }));
    expect(loadHiddenRoleIds('f1')).toBeNull();
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(() => saveHiddenRoleIds('f1', ['a'])).not.toThrow();
    spy.mockRestore();
  });
});
