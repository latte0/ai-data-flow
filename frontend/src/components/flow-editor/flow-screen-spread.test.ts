import { describe, expect, it } from 'vitest';
import { computeFlowLayout, computeLaneBands, resolveNodePositions, type FlowOrientation } from './flow-layout';
import { SHOT_HEIGHT, SHOT_WIDTH, spreadAxis, spreadForScreens, type SpreadNode } from './flow-screen-spread';

const node = (id: string, roleId: string, x: number, y: number, patch: Partial<SpreadNode> = {}): SpreadNode => ({
  id, roleId, x, y, width: 156, height: 52, ...patch,
});
const ROLES = [{ id: 'r1', name: '営業' }, { id: 'r2', name: '品質' }] as never;

function spread(
  nodes: SpreadNode[],
  withScreens: string[],
  orientation: FlowOrientation = 'horizontal',
) {
  const bands = computeLaneBands(
    nodes.map((n) => ({ ...n, x: n.x + n.width / 2, y: n.y + n.height / 2 })) as never,
    ROLES,
    orientation,
  );
  return { ...spreadForScreens({ nodes, bands, withScreens: new Set(withScreens) }), before: bands };
}
const byId = (rects: Array<{ id: string; x: number; y: number; width: number; height: number }>) =>
  Object.fromEntries(rects.map((r) => [r.id, r]));
const overlap = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('spreadAxis（必要な間隔だけ広げる）', () => {
  it('足りない分だけ、その座標から先をずらす。戻すと元の場所になる', () => {
    const axis = spreadAxis([{ from: 0, to: 100, size: 250 }, { from: 100, to: 400, size: 200 }]);
    expect([0, 50, 100, 400].map(axis.at)).toEqual([0, 50, 250, 550]);
    expect([0, 50, 250, 550].map(axis.back)).toEqual([0, 50, 100, 400]);
    // 広げてできたすき間は、すき間のできた座標に戻す
    expect(axis.back(180)).toBe(100);
  });

  it('重なる条件は足し合わせず、いちばん厳しいものに合わせる', () => {
    const axis = spreadAxis([{ from: 0, to: 100, size: 200 }, { from: 10, to: 100, size: 150 }]);
    expect(axis.at(100)).toBe(200);
  });
});

describe('spreadForScreens（画面の画像を並べたときの置き場所）', () => {
  it('画像のある工程は箱＋画像の大きさになり、後ろの工程は重ならない', () => {
    const { rects } = spread([node('a', 'r1', 70, 34), node('b', 'r1', 280, 34), node('c', 'r1', 490, 34)], ['a', 'b']);
    const { a, b, c } = byId(rects);
    expect(a.width).toBeGreaterThanOrEqual(156 + SHOT_WIDTH);
    expect(a.height).toBeGreaterThanOrEqual(SHOT_HEIGHT);
    expect(c).toMatchObject({ width: 156, height: 52 });
    // 矢印を引くすき間（元の 54）も残る
    expect(b.x - (a.x + a.width)).toBe(54);
    expect(c.x - (b.x + b.width)).toBe(54);
    expect(a.x).toBe(70);
  });

  it('同じ列に縦に並ぶ工程も重ならず、帯が中身を包む', () => {
    const { rects, bands } = spread(
      [node('a', 'r1', 70, 22), node('b', 'r1', 70, 92), node('d', 'r2', 70, 200)],
      ['a', 'b', 'd'],
    );
    const { a, b, d } = byId(rects);
    expect(overlap(a, b)).toBe(false);
    const [lane1, lane2] = bands.lanes;
    for (const [rect, lane] of [[a, lane1], [b, lane1], [d, lane2]] as const) {
      expect(rect.y).toBeGreaterThanOrEqual(lane.top);
      expect(rect.y + rect.height).toBeLessThanOrEqual(lane.top + lane.height);
    }
    expect(lane2.top).toBe(lane1.top + lane1.height);
    expect(lane1.centerY).toBe(lane1.top + lane1.height / 2);
    expect(bands.height).toBeGreaterThanOrEqual(lane2.top + lane2.height);
  });

  it('別の帯でも、右にある工程は画像の右へ動く。同じ列の工程は動かさない', () => {
    const { a, b, c } = byId(
      spread([node('a', 'r1', 70, 34), node('b', 'r2', 280, 154), node('c', 'r2', 70, 154)], ['a']).rects,
    );
    expect(b.x - (a.x + a.width)).toBe(54);
    expect(c.x).toBe(70);
  });

  it('縦向きでも重ならず、帯の幅が広がる', () => {
    const { rects, bands, before } = spread(
      [node('a', 'r1', 20, 60), node('b', 'r1', 20, 150), node('c', 'r2', 220, 150)],
      ['a', 'b', 'c'],
      'vertical',
    );
    const { a, b, c } = byId(rects);
    expect(overlap(a, b) || overlap(b, c) || overlap(a, c)).toBe(false);
    expect(b.y).toBeGreaterThan(a.y + a.height);
    const [lane1, lane2] = bands.lanes;
    expect(lane1.width).toBeGreaterThan(before.lanes[0].width);
    expect(a.x).toBeGreaterThanOrEqual(lane1.left);
    expect(a.x + a.width).toBeLessThanOrEqual(lane1.left + lane1.width);
    expect(lane2.left).toBe(lane1.left + lane1.width);
  });

  it('付箋と囲みも同じだけ動き、戻すと元の場所になる', () => {
    const s = spread([node('a', 'r1', 70, 34), node('b', 'r1', 280, 34), node('c', 'r2', 280, 154)], ['a', 'b', 'c']);
    const note = { x: 300, y: 200, width: 100, height: 40 };
    const drawn = s.toDrawn(note);
    expect(drawn.x).toBeGreaterThan(note.x);
    expect(drawn).toMatchObject({ width: 100, height: 40 });
    expect(s.toSaved(drawn)).toEqual(note);
    // 囲みは両端を別々に動かすので、中の工程を包んだまま広がる
    const scope = { x: 60, y: 10, width: 400, height: 90 };
    const wide = s.toDrawn(scope, true);
    expect(wide.width).toBeGreaterThan(scope.width);
    expect(s.toSaved(wide, true)).toEqual(scope);
  });

  it('囲みは、中の工程の画像まで包む。工程のすぐ右や下の付箋に画像が重ならない', () => {
    const s = spread([node('a', 'r1', 70, 34), node('b', 'r1', 280, 34)], ['a', 'b']);
    const { b } = byId(s.rects);
    const scope = s.toDrawn({ x: 60, y: 24, width: 386, height: 72 }, true);
    expect(scope.x + scope.width).toBeGreaterThanOrEqual(b.x + b.width);
    expect(scope.y).toBeLessThanOrEqual(b.y);
    expect(scope.y + scope.height).toBeGreaterThanOrEqual(b.y + b.height);
    expect(overlap(s.toDrawn({ x: 440, y: 40, width: 60, height: 40 }), b)).toBe(false);
    expect(overlap(s.toDrawn({ x: 280, y: 90, width: 60, height: 40 }), b)).toBe(false);
  });

  it.each(['horizontal', 'vertical'] as const)('枝分かれのある図でも、%s で工程どうしが重ならない', (orientation) => {
    const ids = Array.from({ length: 14 }, (_, i) => `n${i}`);
    const inputs = ids.map((id, i) => ({
      id,
      roleId: i % 5 === 3 ? 'r2' : 'r1',
      order: i,
      type: i % 4 === 1 ? 'DECISION' : 'PROCESS',
    }));
    const edges = ids.slice(1).map((id, i) => ({ id: `e${i}`, source: ids[Math.floor(i / 1.6)], target: id }));
    const layout = computeFlowLayout(inputs as never, edges as never, ROLES, { orientation } as never);
    const placed = resolveNodePositions(
      inputs.map((n) => ({ ...n, width: 156, height: 52, position: null })),
      edges as never,
      ROLES,
      layout,
    );
    const nodes = inputs.map((n) => node(n.id, n.roleId, placed.get(n.id)!.x, placed.get(n.id)!.y, { type: n.type }));
    for (const withScreens of [ids, ids.filter((_, i) => i % 3 === 0)]) {
      const { rects } = spread(nodes, withScreens, orientation);
      for (const a of rects) for (const b of rects) if (a.id < b.id) expect([a.id, b.id, overlap(a, b)]).toEqual([a.id, b.id, false]);
    }
  });

  it('画像が無ければ何も動かさない', () => {
    const nodes = [node('a', 'r1', 70, 34), node('b', 'r1', 100, 40)];
    const s = spread(nodes, []);
    expect(s.rects).toEqual(nodes.map(({ id, x, y, width, height }) => ({ id, x, y, width, height })));
    expect(s.bands).toEqual(s.before);
  });
});
