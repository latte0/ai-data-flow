/**
 * GAP分析ツール（80/20・ギャップ・漏れ）の計算だけを切り出した純粋関数。
 * React に依存しない（単体テスト可能）。
 */

/** 入力文字列 → 数値（カンマ・空白を除去。数値でなければ 0）。 */
export const numVal = (v: string | undefined) => {
  const n = Number(String(v ?? '').replace(/[, ]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

export type ParetoRow = { code: string; count: string; amount: string };
export type AbcRank = 'A' | 'B' | 'C';

// 割り切れない金額の累積誤差で境目がずれないようにする許容幅（%）
const SHARE_EPSILON = 1e-9;

/**
 * 金額降順 → 累積金額 → 累積シェア% → ABCランク。
 * ランクは「自分より上位の累積シェア」で決める（80%未満=A / 95%未満=B / それ以外=C）。
 * 自分を含む累積で判定すると、1品目で80%超を占める主力が B や C（撤退候補）になるため。
 */
export function rankPareto(rows: ParetoRow[]) {
  const valid = rows
    .map((r) => ({ ...r, amt: numVal(r.amount) }))
    .filter((r) => r.code.trim() !== '' || r.amt !== 0);
  const total = valid.reduce((s, r) => s + r.amt, 0);
  const sorted = [...valid].sort((a, b) => b.amt - a.amt);
  const share = (v: number) => (total > 0 ? (v / total) * 100 : 0);
  let cum = 0;
  return {
    total,
    n: sorted.length,
    list: sorted.map((r, i) => {
      const before = share(cum);
      cum += r.amt;
      const rank: AbcRank =
        before < 80 - SHARE_EPSILON ? 'A' : before < 95 - SHARE_EPSILON ? 'B' : 'C';
      return { ...r, idx: i, cum, cumShare: share(cum), rank };
    }),
  };
}

export type GapRow = {
  metric: string;
  self: string;
  benchmark: string;
  factor: string;
  contribution: string;
  hasAction: 'YES' | 'NO';
};

/** 要因ごとの寄与・シェア%。idx は入力表（空行を含む）の行番号。 */
export function computeGapFactors(rows: GapRow[]) {
  const valid = rows
    .map((r, idx) => ({ ...r, idx }))
    .filter((r) => r.metric.trim() !== '' || r.factor.trim() !== '');
  const gapTotal = valid.reduce((s, r) => s + numVal(r.contribution), 0);
  const denom = Math.abs(gapTotal);
  return valid.map((r) => {
    const gap = numVal(r.self) - numVal(r.benchmark);
    const contribution = numVal(r.contribution);
    const factorShare = denom > 0 ? (Math.abs(contribution) / denom) * 100 : 0;
    return { ...r, gap, contribution, factorShare };
  });
}

export type LeakRow = { stage: string; passCount: string; hypothesis: string };

/** 段歩留り・全体歩留り・真因段。idx / worstIdx は入力表（空行を含む）の行番号。 */
export function computeLeakFunnel(rows: LeakRow[]) {
  const valid = rows
    .map((r, idx) => ({ ...r, idx }))
    .filter((r) => r.stage.trim() !== '' || r.passCount.trim() !== '');
  const withYield = valid.map((r, i) => {
    const cnt = numVal(r.passCount);
    const prev = i > 0 ? numVal(valid[i - 1].passCount) : 0;
    const stageYield = i === 0 ? 100 : prev > 0 ? (cnt / prev) * 100 : 0;
    return { ...r, cnt, stageYield, isFirst: i === 0 };
  });
  const first = withYield[0]?.cnt ?? 0;
  const last = withYield[withYield.length - 1]?.cnt ?? 0;
  const totalYield = first > 0 ? (last / first) * 100 : 0;
  // 真因段 = 段歩留り最小（最初の段は基準なので除外）
  let worstIdx = -1;
  let worstYield = Infinity;
  withYield.forEach((r) => {
    if (!r.isFirst && r.stageYield < worstYield) {
      worstYield = r.stageYield;
      worstIdx = r.idx;
    }
  });
  return { withYield, totalYield, worstIdx };
}
