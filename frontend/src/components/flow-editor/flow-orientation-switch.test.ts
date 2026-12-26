import { describe, it, expect } from 'vitest';
import {
  computeFlowLayout,
  computeLaneBands,
  drawnNodeSize,
  type LayoutInputEdge,
  type LayoutInputNode,
  type LayoutRole,
} from './flow-layout';
import { notePlaces, restoreBeforeSwitch, swapHandleSide, switchNotes, switchOrientation, type SwitchNode } from './flow-orientation-switch';

const roles: LayoutRole[] = ['a', 'b', 'c'].map((id) => ({ id, name: id }));
const node = (id: string, roleId: string | null, x: number, y: number, extra: Partial<SwitchNode> = {}): SwitchNode => ({
  id, roleId, x, y, width: 156, height: 52, ...extra,
});
const place = (nodes: SwitchNode[], to: ReadonlyMap<string, { x: number; y: number }>) =>
  nodes.map((n) => ({ ...n, ...to.get(n.id)! }));
const drawn = (n: SwitchNode) => {
  const s = drawnNodeSize(n);
  return { id: n.id, x: n.x + (n.width - s.width) / 2, y: n.y + (n.height - s.height) / 2, ...s };
};
const overlapping = (nodes: SwitchNode[]) => {
  const r = nodes.map(drawn);
  return r.flatMap((a, i) =>
    r.slice(i + 1).filter((b) =>
      a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height,
    ).map((b) => `${a.id}-${b.id}`));
};
const outsideLane = (nodes: SwitchNode[], to: 'horizontal' | 'vertical') => {
  const { lanes } = computeLaneBands(
    nodes.map((n) => ({ ...n, x: n.x + n.width / 2, y: n.y + n.height / 2 })), roles, to,
  );
  return nodes.filter((n) => {
    const l = lanes.find((x) => x.roleId === (n.roleId ?? '__unassigned__'))!;
    const r = drawn(n);
    return to === 'horizontal'
      ? r.y < l.top || r.y + r.height > l.top + l.height
      : r.x < l.left || r.x + r.width > l.left + l.width;
  }).map((n) => n.id);
};
const tidy = (nodes: LayoutInputNode[], edges: LayoutInputEdge[], orientation: 'horizontal' | 'vertical') =>
  computeFlowLayout(nodes, edges, roles, { orientation }).nodes.map(
    (n): SwitchNode => ({
      id: n.id, roleId: n.roleId, type: n.type, width: n.width, height: n.height,
      x: n.x - n.width / 2, y: n.y - n.height / 2,
    }),
  );
const xy = (nodes: SwitchNode[]) => Object.fromEntries(nodes.map((n) => [n.id, [Math.round(n.x), Math.round(n.y)]]));

describe('switchOrientation（並びを保って縦横を入れ替える）', () => {
  // 手で並べた図: 矢印の順ではなく、置いた順（c1 は a2 より手前）に意味がある
  const hand = [
    node('a1', 'a', 70, 34), node('a2', 'a', 700, 34),
    node('b1', 'b', 346, 154), node('b2', 'b', 346, 224),
    node('c1', 'c', 500, 332),
  ];

  it('手で並べた前後と上下の順を、そのまま縦の図に移す', () => {
    const { positions } = switchOrientation({ nodes: hand, roles, from: 'horizontal', to: 'vertical' });
    const v = place(hand, positions);
    const by = (k: 'x' | 'y', list: SwitchNode[]) => [...list].sort((p, q) => p[k] - q[k]).map((n) => n.id);
    expect(by('y', v.filter((n) => n.id !== 'b2'))).toEqual(['a1', 'b1', 'c1', 'a2']);
    expect(positions.get('b1')!.y).toBe(positions.get('b2')!.y);
    expect(positions.get('b1')!.x).toBeLessThan(positions.get('b2')!.x);
    expect(overlapping(v)).toEqual([]);
    expect(outsideLane(v, 'vertical')).toEqual([]);
  });

  it('横→縦→横で元の場所に戻る', () => {
    const v = place(hand, switchOrientation({ nodes: hand, roles, from: 'horizontal', to: 'vertical' }).positions);
    const h = place(v, switchOrientation({ nodes: v, roles, from: 'vertical', to: 'horizontal' }).positions);
    const moved = hand.map((n, i) => Math.max(Math.abs(n.x - h[i].x), Math.abs(n.y - h[i].y)));
    expect(Math.max(...moved)).toBeLessThanOrEqual(12);
  });

  it('整形した図を回すと、その向きで整形した図と同じになる', () => {
    const nodes: LayoutInputNode[] = [
      { id: 's', type: 'START', roleId: 'a', order: 0 },
      { id: 'd', type: 'DECISION', roleId: 'b', order: 1 },
      { id: 'p1', type: 'PROCESS', roleId: 'b', order: 2 },
      { id: 'p2', type: 'PROCESS', roleId: 'b', order: 3 },
      { id: 'q', type: 'SYSTEM_INTEGRATION', roleId: 'c', order: 4 },
      { id: 'e', type: 'END', roleId: 'a', order: 5 },
    ];
    const edges = [['s', 'd'], ['d', 'p1'], ['d', 'p2'], ['p1', 'q'], ['p2', 'q'], ['q', 'e']].map(
      ([source, target]) => ({ id: `${source}${target}`, source, target }),
    );
    for (const [from, to] of [['horizontal', 'vertical'], ['vertical', 'horizontal']] as const) {
      const before = tidy(nodes, edges, from);
      const after = place(before, switchOrientation({ nodes: before, roles, from, to }).positions);
      expect(xy(after)).toEqual(xy(tidy(nodes, edges, to)));
    }
  });

  it('わずかなずれ（12px まで）は、回すときにそろえる', () => {
    const nodes = [node('a1', 'a', 70, 34), node('a2', 'a', 346, 40), node('b1', 'b', 352, 154)];
    const { positions: p } = switchOrientation({ nodes, roles, from: 'horizontal', to: 'vertical' });
    expect(p.get('a1')!.x).toBe(p.get('a2')!.x);
    expect(p.get('a2')!.y).toBe(p.get('b1')!.y);
  });

  it('大きさがばらばらでも、重ならず自分の帯に入る', () => {
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let round = 0; round < 200; round++) {
      const from = round % 2 ? 'vertical' : 'horizontal';
      const to = from === 'horizontal' ? 'vertical' : 'horizontal';
      const all: SwitchNode[] = Array.from({ length: 12 }, (_, i) => {
        const lane = rnd(3);
        const [main, cross] = [rnd(1500), lane * 600 + rnd(400)];
        return node(`n${i}`, roles[lane].id, from === 'horizontal' ? main : cross, from === 'horizontal' ? cross : main, {
          width: 120 + rnd(160), height: 40 + rnd(80), type: rnd(4) ? 'PROCESS' : 'DECISION',
        });
      });
      const after = place(all, switchOrientation({ nodes: all, roles, from, to }).positions);
      expect([round, overlapping(after), outsideLane(after, to)]).toEqual([round, [], []]);
    }
  });

  it('同じ場所に重なっていた工程は、並べて見えるようにする', () => {
    const nodes = [node('a1', 'a', 70, 34), node('a2', 'a', 70, 34), node('a3', 'a', 100, 34)];
    const { positions } = switchOrientation({ nodes, roles, from: 'horizontal', to: 'vertical' });
    expect(overlapping(place(nodes, positions))).toEqual([]);
  });

  it('付箋の場所は、近くの工程との前後・上下を保って移る', () => {
    const { positions, mapPoint } = switchOrientation({ nodes: hand, roles, from: 'horizontal', to: 'vertical' });
    const c = (id: string) => ({ x: positions.get(id)!.x + 78, y: positions.get(id)!.y + 26 });
    // 工程の真上にある点は、工程の真上へ
    expect(mapPoint({ x: 70 + 78, y: 34 + 26 })).toEqual(c('a1'));
    // b1 の右隣（後ろ側）の点は、縦では b1 の下へ
    const right = mapPoint({ x: 346 + 78 + 60, y: 154 + 26 });
    expect(right.x).toBeCloseTo(c('b1').x);
    expect(right.y).toBeGreaterThan(c('b1').y);
  });

  it('帯の外に置いた付箋は、帯からの距離を保って外に置く', () => {
    const { mapPoint, bands } = switchOrientation({ nodes: hand, roles, from: 'horizontal', to: 'vertical' });
    expect(mapPoint({ x: 148, y: -50 }).x).toBe(-50);
    const bottom = computeLaneBands(
      hand.map((n) => ({ ...n, x: n.x + 78, y: n.y + 26 })), roles, 'horizontal',
    ).height;
    expect(mapPoint({ x: 148, y: bottom + 90 }).x).toBe(bands.width + 90);
  });
});

describe('switchNotes（付箋・囲み・画像を一緒に回す）', () => {
  const nodes = [node('a1', 'a', 70, 34), node('b1', 'b', 346, 154), node('b2', 'b', 622, 154)];
  const result = switchOrientation({ nodes, roles, from: 'horizontal', to: 'vertical' });
  const after = place(nodes, result.positions);
  const hit = (n: { positionX: number; positionY: number }, w: number, h: number) =>
    after.filter((r) => n.positionX < r.x + r.width && r.x < n.positionX + w && n.positionY < r.y + r.height && r.y < n.positionY + h).map((r) => r.id);

  it('工程に重なっていなかった付箋は、回したあとも工程に重ねない', () => {
    const [p] = switchNotes([{ id: 's', x: 346, y: 212, width: 200, height: 96 }], nodes, result);
    expect(hit(p, 200, 96)).toEqual([]);
    // b1 のそばに残る
    const b1 = after[1];
    expect(Math.abs(p.positionX + 100 - (b1.x + 78))).toBeLessThan(260);
    expect(Math.abs(p.positionY + 48 - (b1.y + 26))).toBeLessThan(120);
  });

  it('わざと工程に重ねた印は、その工程に重ねたままにする', () => {
    const [p] = switchNotes([{ id: 'i', x: 480, y: 140, width: 48, height: 48 }], nodes, result);
    expect(hit(p, 48, 48)).toEqual(['b1']);
  });

  it('囲みは中の工程に合わせ、余白の上下と左右を入れ替える', () => {
    // b1 と b2 を囲む。左右 20・上 30・下 14
    const scope = { id: 'x', x: 326, y: 124, width: 472, height: 96, scope: true };
    const [p] = switchNotes([scope], nodes, result);
    const [b1, b2] = [after[1], after[2]];
    expect(p).toEqual({
      id: 'x', positionX: b1.x - 30, positionY: b1.y - 20, width: 156 + 30 + 14, height: b2.y + 52 - b1.y + 40,
    });
  });

  it('工程の無い囲みは、大きさを変えずに場所だけ移す', () => {
    const [p] = switchNotes([{ id: 'x', x: 900, y: 20, width: 100, height: 60, scope: true }], nodes, result);
    expect([p.width, p.height]).toEqual([undefined, undefined]);
  });
});

describe('swapHandleSide（手で決めた矢印の辺も一緒に回す）', () => {
  it('右⇔下・左⇔上。自動のものは自動のまま', () => {
    expect(['right', 'bottom', 'left', 'top', null].map((s) => swapHandleSide(s))).toEqual(
      ['bottom', 'right', 'top', 'left', null],
    );
  });
});

describe('notePlaces（いま置いてある場所の控え）', () => {
  it('大きさまで控えるのは囲みだけ（大きさ未設定の付箋に、既定の大きさを書き込まない）', () => {
    expect(
      notePlaces([
        { id: 'memo', x: 10, y: 20, width: 180, height: 90 },
        { id: 'area', x: 0, y: 0, width: 400, height: 200, scope: true },
      ]),
    ).toEqual([
      { id: 'memo', positionX: 10, positionY: 20 },
      { id: 'area', positionX: 0, positionY: 0, width: 400, height: 200 },
    ]);
  });
});

describe('restoreBeforeSwitch（切り替えてすぐ戻したとき）', () => {
  const memo = {
    to: 'vertical' as const,
    nodes: [
      { id: 'n1', roleId: 'a', before: { x: 71, y: 37 }, after: { x: 22, y: 70 } },
      { id: 'n2', roleId: 'b', before: { x: 350, y: 160 }, after: { x: 222, y: 210 } },
    ],
    notes: [{ before: { id: 's1', positionX: 500, positionY: 9 }, after: { id: 's1', positionX: 44, positionY: 300 } }],
  };
  const now = [{ id: 'n1', roleId: 'a', x: 22, y: 70 }, { id: 'n2', roleId: 'b', x: 222, y: 210 }];
  const note = { id: 's1', positionX: 44, positionY: 300 };

  it('何も動かしていなければ、切り替える前の場所をそのまま返す', () => {
    const r = restoreBeforeSwitch(memo, 'vertical', now, [note])!;
    expect(Object.fromEntries(r.positions)).toEqual({ n1: { x: 71, y: 37 }, n2: { x: 350, y: 160 } });
    expect(r.notes).toEqual([memo.notes[0].before]);
  });

  it('動かした付箋は戻さない（工程は戻す）', () => {
    expect(restoreBeforeSwitch(memo, 'vertical', now, [{ ...note, positionY: 340 }])!.notes).toEqual([]);
  });

  it('工程を動かした・足した・消した・担当を変えたときや、向きが違うときは使わない', () => {
    expect(restoreBeforeSwitch(memo, 'horizontal', now, [])).toBeNull();
    expect(restoreBeforeSwitch(memo, 'vertical', [{ ...now[0], x: 60 }, now[1]], [])).toBeNull();
    expect(restoreBeforeSwitch(memo, 'vertical', [...now, { ...now[0], id: 'n3' }], [])).toBeNull();
    expect(restoreBeforeSwitch(memo, 'vertical', [now[0]], [])).toBeNull();
    expect(restoreBeforeSwitch(memo, 'vertical', [now[0], { ...now[1], roleId: 'a' }], [])).toBeNull();
    expect(restoreBeforeSwitch(null, 'vertical', now, [])).toBeNull();
  });
});
