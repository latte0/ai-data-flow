import { describe, expect, it } from 'vitest';
import { computeTreeLayout, TREE_COLUMN_GAP, TREE_NODE_WIDTH } from './issue-tree-layout';

const tree = new Map([
  ['root', ['a', 'b']],
  ['a', ['a1', 'a2']],
  ['b', ['b1']],
]);
const depth: Record<string, number> = { root: 0, a: 1, b: 1, a1: 2, a2: 2, b1: 2 };

const overlaps = (positions: Map<string, { x: number; y: number }>, heights: Map<string, number>) => {
  const ids = Array.from(positions.keys());
  return ids.flatMap((p, i) =>
    ids.slice(i + 1).filter((q) => {
      if (depth[p] !== depth[q]) return false;
      const [a, b] = [positions.get(p)!, positions.get(q)!];
      return a.y < b.y + heights.get(q)! && b.y < a.y + heights.get(p)!;
    }),
  );
};

describe('computeTreeLayout', () => {
  it('背の高いカードがあっても、同じ列のカードは重ならない', () => {
    const heights = new Map([['root', 150], ['a', 330], ['b', 260], ['a1', 300], ['a2', 120], ['b1', 90]]);
    for (const spacing of [0.6, 1, 2]) {
      expect(overlaps(computeTreeLayout('root', tree, heights, spacing), heights)).toEqual([]);
    }
  });

  it('子1つの親は、中央をそろえる', () => {
    const heights = new Map([['root', 100], ['b1', 200]]);
    const pos = computeTreeLayout('root', new Map([['root', ['b1']]]), heights);
    expect(pos.get('root')!.y + 50).toBe(pos.get('b1')!.y + 100);
    expect(pos.get('b1')!.x).toBe(TREE_NODE_WIDTH + TREE_COLUMN_GAP);
  });

  it('子のまとまりより背の高い親も、上の部分木に食い込まない', () => {
    const heights = new Map([['root', 80], ['a', 100], ['b', 600], ['a1', 80], ['a2', 80], ['b1', 80]]);
    expect(overlaps(computeTreeLayout('root', tree, heights), heights)).toEqual([]);
  });

  it('間隔を狭めても、親と子のカードは横に重ならない', () => {
    expect(computeTreeLayout('root', tree, new Map(), 0.6).get('a')!.x).toBeGreaterThan(TREE_NODE_WIDTH);
  });

  it('高さが分からないうちも配置できる', () => {
    expect(computeTreeLayout('root', tree).size).toBe(6);
  });
});
