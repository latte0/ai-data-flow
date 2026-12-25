import { describe, expect, it } from 'vitest';
import { rebaseDraft } from './draft';

describe('rebaseDraft', () => {
  it('手を付けていない欄は、保存済みの新しい値に追従する', () => {
    expect(rebaseDraft('旧', '旧', '新')).toBe('新');
  });

  it('入力中の欄は、ほかの欄の保存や再読み込みで消えない', () => {
    expect(rebaseDraft('入力中', '旧', '旧')).toBe('入力中');
    expect(rebaseDraft('入力中', '旧', '別の人の変更')).toBe('入力中');
  });
});
