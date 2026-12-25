import { validateFlowGraph } from './flow-graph';
import { normalizeNodeScreens, normalizeScreenSlug } from './screen-slug';

const ctx = {
  existingNodeIds: new Set(['existing']),
  roleIds: new Set(['r1']),
  informationTypeIds: new Set(['i1']),
};

describe('validateFlowGraph', () => {
  it('key と既存ノード ID のどちらも矢印の端点にできる', () => {
    expect(
      validateFlowGraph(
        {
          nodes: [{ key: 'a', label: '受注', roleId: 'r1' }],
          edges: [{ from: 'existing', to: 'a', informationTypeId: 'i1' }],
        },
        ctx,
      ),
    ).toEqual([]);
  });

  it('参照の誤りを 1 回でまとめて返す', () => {
    const problems = validateFlowGraph(
      {
        nodes: [
          { key: 'a', label: '受注', roleId: 'other-project' },
          { key: 'a', label: ' ' },
        ],
        edges: [
          { from: 'a', to: 'typo' },
          { from: 'a', to: 'a' },
          { from: 'existing', to: 'a', informationTypeId: 'x' },
        ],
      },
      ctx,
    );
    expect(problems).toHaveLength(6);
    expect(problems.join('\n')).toContain('to "typo"');
  });
});

describe('画面 slug の正規化', () => {
  it('スクリーンショット側と同じ形にそろえる', () => {
    expect(['orders/new/', '/orders/new', '', '/', '//'].map(normalizeScreenSlug)).toEqual([
      '/orders/new',
      '/orders/new',
      '/',
      '/',
      '/',
    ]);
  });
  it('同じ画面の重複を落として順番を振る', () => {
    expect(
      normalizeNodeScreens([{ slug: 'a', label: '一覧' }, { slug: '/a/' }, { slug: '/b', label: ' ' }]),
    ).toEqual([
      { slug: '/a', label: '一覧', order: 0 },
      { slug: '/b', label: null, order: 1 },
    ]);
  });
});
