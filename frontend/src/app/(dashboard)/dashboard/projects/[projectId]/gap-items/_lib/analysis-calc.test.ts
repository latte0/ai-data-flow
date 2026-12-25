import { describe, expect, it } from 'vitest';
import {
  computeGapFactors,
  computeLeakFunnel,
  rankPareto,
} from './analysis-calc';

const pareto = (code: string, amount: string) => ({ code, count: '', amount });

describe('rankPareto', () => {
  it('1品目だけなら主力（A）にする', () => {
    expect(rankPareto([pareto('X', '100')]).list.map((r) => r.rank)).toEqual(['A']);
  });

  it('1品目で80%を超える主力も A のままにする', () => {
    const { list } = rankPareto([pareto('X', '90'), pareto('Y', '7'), pareto('Z', '3')]);
    expect(list.map((r) => [r.code, r.rank])).toEqual([
      ['X', 'A'],
      ['Y', 'B'],
      ['Z', 'C'],
    ]);
  });

  it('自分より上位の累積が 80% / 95% に達したら B / C に下げる', () => {
    const { list } = rankPareto([
      pareto('a', '50'),
      pareto('b', '30'),
      pareto('c', '15'),
      pareto('d', '5'),
    ]);
    expect(list.map((r) => r.rank)).toEqual(['A', 'A', 'B', 'C']);
  });

  it('割り切れない金額でも累積 80% の境目がずれない', () => {
    const { list } = rankPareto([
      pareto('a', '0.7'),
      pareto('b', '0.1'),
      pareto('c', '0.1'),
      pareto('d', '0.1'),
    ]);
    expect(list.map((r) => r.rank)).toEqual(['A', 'A', 'B', 'B']);
  });
});

describe('computeGapFactors', () => {
  it('空行を飛ばしても元の行番号を保つ', () => {
    const blank = { metric: '', self: '', benchmark: '', factor: '', contribution: '', hasAction: 'YES' as const };
    const out = computeGapFactors([
      blank,
      { ...blank, metric: '転嫁率', self: '39', benchmark: '68', contribution: '-10' },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ idx: 1, gap: -29, contribution: -10, factorShare: 100 });
  });
});

describe('computeLeakFunnel', () => {
  it('空行があっても真因段を正しい行に付ける', () => {
    const out = computeLeakFunnel([
      { stage: '', passCount: '', hypothesis: '' },
      { stage: '認知', passCount: '1000', hypothesis: '' },
      { stage: '提案', passCount: '100', hypothesis: '' },
      { stage: '受注', passCount: '50', hypothesis: '' },
    ]);
    expect(out.worstIdx).toBe(2);
    expect(out.withYield.map((r) => r.idx)).toEqual([1, 2, 3]);
    expect(out.totalYield).toBe(5);
  });
});
