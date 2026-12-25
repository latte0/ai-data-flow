import { describe, it, expect, beforeEach, vi } from 'vitest';
import { loadHiddenRoleIds, saveHiddenRoleIds, visibleRolesOf } from './hidden-roles';

const role = (id: string) => ({ id, name: id });

describe('hidden-roles（非表示にしたロールの記憶）', () => {
  beforeEach(() => localStorage.clear());

  it('隠したロールだけを覚え、あとから作られたロールは表示される', () => {
    saveHiddenRoleIds('f1', ['b']);
    const hidden = loadHiddenRoleIds('f1');
    expect(visibleRolesOf([role('a'), role('b'), role('new')], hidden).map((r) => r.id)).toEqual([
      'a',
      'new',
    ]);
  });

  it('フローごとに別々に覚える', () => {
    saveHiddenRoleIds('f1', ['b']);
    expect(loadHiddenRoleIds('f2')).toEqual([]);
  });

  it('以前の「表示するロール」の保存値は読まない（いったん全部表示に戻す）', () => {
    localStorage.setItem('flow-roles-f1', JSON.stringify(['a']));
    expect(loadHiddenRoleIds('f1')).toEqual([]);
  });

  it('壊れた保存値や localStorage が使えない環境でも落ちない', () => {
    localStorage.setItem('flow-hidden-roles-f1', '{oops');
    expect(loadHiddenRoleIds('f1')).toEqual([]);
    localStorage.setItem('flow-hidden-roles-f1', JSON.stringify({ a: 1 }));
    expect(loadHiddenRoleIds('f1')).toEqual([]);
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(() => saveHiddenRoleIds('f1', ['a'])).not.toThrow();
    spy.mockRestore();
  });
});
