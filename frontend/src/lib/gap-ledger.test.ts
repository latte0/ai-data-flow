import { describe, expect, it } from 'vitest';
import { diffLedgerRows } from './gap-ledger';

const DEFAULTS = { phase: 'NONE', target: '', note: '' };
type Row = { gapId: string; phase: string; target: string; note: string };

describe('diffLedgerRows', () => {
  const saved: Record<string, Row> = {
    a: { gapId: 'a', phase: 'Q', target: '9月末', note: 'メモ' },
    b: { gapId: 'b', phase: 'P2', target: '', note: '' },
  };

  it('変更した GAP の変更したキーだけを返す', () => {
    const next = { ...saved, a: { ...saved.a, phase: 'P3' } };
    expect(diffLedgerRows(saved, Object.values(next), DEFAULTS)).toEqual([
      { gapId: 'a', phase: 'P3' },
    ]);
  });

  it('変更が無ければ空配列を返す', () => {
    expect(diffLedgerRows(saved, Object.values(saved), DEFAULTS)).toEqual([]);
  });

  it('台帳行が無い GAP は既定値との差分だけを返す', () => {
    const next: Row[] = [
      { gapId: 'c', phase: 'NONE', target: '', note: '新しいメモ' },
      { gapId: 'd', phase: 'NONE', target: '', note: '' },
    ];
    expect(diffLedgerRows(saved, next, DEFAULTS)).toEqual([
      { gapId: 'c', note: '新しいメモ' },
    ]);
  });

  it('値を空に戻した変更も送る', () => {
    expect(
      diffLedgerRows(saved, [{ ...saved.a, target: '' }], DEFAULTS),
    ).toEqual([{ gapId: 'a', target: '' }]);
  });
});
