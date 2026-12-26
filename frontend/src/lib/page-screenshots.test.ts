import { describe, expect, it } from 'vitest';
import { groupByUrl, type PageScreenshotList } from './page-screenshots';

const shot = (id: string, slug: string, order = 0) => ({ id, slug, order, caption: id, source: 'UPLOAD', blobUrl: `https://blob/${id}`, linkUrl: null });

describe('groupByUrl（URL ごとに、画像・画面・使っている工程をまとめる）', () => {
  it('画像の無い URL も落とさず、URL の順に並べる', () => {
    const groups = groupByUrl({
      items: [shot('b', '/orders', 2), shot('a', '/orders', 1), shot('c', '/login')],
      screens: [
        { id: 's1', code: 'S-01', name: '注文一覧', slug: '/orders', images: [] },
        { id: 's2', code: 'S-02', name: '在庫', slug: '/stock', images: [] },
      ],
      usedIn: [{ slug: '/orders', nodeId: 'n1', nodeLabel: '見る', flowId: 'f1', flowName: '受注' }, { slug: '/new', nodeId: 'n2', nodeLabel: '作る', flowId: 'f1', flowName: '受注' }],
    } as unknown as PageScreenshotList);
    expect(groups.map((g) => [g.slug, g.shots.map((s) => s.id), g.screens.length, g.usedIn.length])).toEqual([
      ['/login', ['c'], 0, 0],
      ['/new', [], 0, 1],
      ['/orders', ['a', 'b'], 1, 1],
      ['/stock', [], 1, 0],
    ]);
  });
});
