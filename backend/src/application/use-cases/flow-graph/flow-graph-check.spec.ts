import { checkFlowGraph, FlowCheckNode, FlowCheckEdge } from './flow-graph-check';

const n = (id: string, type = 'PROCESS', roleId: string | null = 'r1'): FlowCheckNode => ({
  id,
  type,
  label: id,
  roleId,
});
const e = (
  sourceNodeId: string,
  targetNodeId: string,
  extra: Partial<FlowCheckEdge> = {},
): FlowCheckEdge => ({ id: `${sourceNodeId}>${targetNodeId}`, sourceNodeId, targetNodeId, ...extra });
const codes = (nodes: FlowCheckNode[], edges: FlowCheckEdge[]) =>
  checkFlowGraph(nodes, edges).issues.map((i) => i.code);

describe('checkFlowGraph', () => {
  it('開始→処理→終了の正しいフローは指摘なし', () => {
    const r = checkFlowGraph([n('S', 'START'), n('A'), n('E', 'END')], [e('S', 'A'), e('A', 'E')]);
    expect(r.issues).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it('開始へ入る矢印・終了から出る矢印は「向きが逆」のエラーにする', () => {
    const r = checkFlowGraph([n('S', 'START'), n('A'), n('E', 'END')], [e('A', 'S'), e('E', 'A')]);
    expect(r.ok).toBe(false);
    expect(r.issues.filter((i) => i.severity === 'error').map((i) => i.code).sort()).toEqual([
      'EDGE_INTO_START',
      'EDGE_OUT_OF_END',
    ]);
    expect(r.issues.find((i) => i.code === 'EDGE_INTO_START')!.edgeIds).toEqual(['A>S']);
  });

  it('自己ループ・重複・孤立を検出する', () => {
    const got = codes(
      [n('S', 'START'), n('A'), n('E', 'END'), n('X')],
      [e('S', 'A'), e('S', 'A', { id: 'dup' }), e('A', 'A'), e('A', 'E')],
    );
    expect(got).toEqual(expect.arrayContaining(['SELF_LOOP', 'DUPLICATE_EDGE', 'ISOLATED_NODE']));
  });

  it('分岐は 2 本以上の出口と条件ラベルを要求する', () => {
    const nodes = [n('S', 'START'), n('D', 'DECISION'), n('A'), n('E', 'END')];
    expect(codes(nodes, [e('S', 'D'), e('D', 'A'), e('A', 'E')])).toContain('DECISION_SINGLE_BRANCH');
    expect(
      codes(nodes, [e('S', 'D'), e('D', 'A', { label: 'はい' }), e('D', 'E'), e('A', 'E')]),
    ).toContain('DECISION_UNLABELED_BRANCH');
    expect(
      codes(nodes, [
        e('S', 'D'),
        e('D', 'A', { label: 'はい' }),
        e('D', 'E', { condition: 'いいえ' }),
        e('A', 'E'),
      ]),
    ).toEqual([]);
  });

  it('途中で切れている工程・開始から届かない工程・担当なしを検出する', () => {
    const got = codes(
      [n('S', 'START'), n('A'), n('B', 'PROCESS', null), n('C'), n('E', 'END')],
      [e('S', 'A'), e('B', 'C'), e('C', 'E')],
    );
    expect(got).toEqual(expect.arrayContaining(['DEAD_END', 'NO_INCOMING', 'NO_ROLE']));
  });

  it('差し戻しのある循環は指摘しない', () => {
    const got = codes(
      [n('S', 'START'), n('A'), n('D', 'DECISION'), n('E', 'END')],
      [e('S', 'A'), e('A', 'D'), e('D', 'A', { label: '差し戻し' }), e('D', 'E', { label: '承認' })],
    );
    expect(got).toEqual([]);
  });

  it('空のフローは EMPTY だけを返す', () => {
    expect(codes([], [])).toEqual(['EMPTY']);
  });
});
