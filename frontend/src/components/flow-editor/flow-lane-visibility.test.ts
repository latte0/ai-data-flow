import { describe, it, expect } from 'vitest';
import { computeLaneBands, type BandInputNode, type LayoutRole } from './flow-layout';
import { hideLanes, unusedRoleIds } from './flow-lane-visibility';

const roles: LayoutRole[] = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id }));
const at = (id: string, roleId: string | null, y: number, x = 100): BandInputNode => ({
  id, roleId, x, y, width: 156, height: 52,
});
const spans = (lanes: Array<{ roleId: string; top: number; height: number }>) =>
  lanes.map((l) => [l.roleId, l.top, l.height]);

describe('hideLanes（隠した帯の分を詰めて描く）', () => {
  // a と d だけに工程がある。b・c は空の帯（各 120）
  const nodes = [at('n1', 'a', 60), at('n2', 'd', 420)];
  const full = computeLaneBands(nodes, roles, 'horizontal');

  it('隠した帯の厚みだけ後ろの帯を手前へ詰め、残る帯の厚みは変えない', () => {
    const { bands } = hideLanes(full, new Set(['b', 'c']));
    expect(spans(full.lanes)).toEqual([['a', 0, 120], ['b', 120, 120], ['c', 240, 120], ['d', 360, 120]]);
    expect(spans(bands.lanes)).toEqual([['a', 0, 120], ['d', 120, 120]]);
    expect(bands.height).toBe(full.height - 240);
    expect(bands.width).toBe(full.width);
  });

  it('工程をずらす量を引くと、詰めた帯の中の同じ場所に入る', () => {
    const { bands, offsetOf } = hideLanes(full, new Set(['b', 'c']));
    expect([offsetOf('a'), offsetOf('d')]).toEqual([0, 240]);
    const drawn = nodes.map((n) => ({ ...n, y: n.y - offsetOf(n.roleId) }));
    const shown = roles.filter((r) => r.id === 'a' || r.id === 'd');
    expect(spans(computeLaneBands(drawn, shown, 'horizontal').lanes)).toEqual(spans(bands.lanes));
  });

  it('縦向きでは列を左へ詰める', () => {
    const v = computeLaneBands(
      [at('n1', 'a', 100, 90), at('n2', 'd', 100, 600)], roles, 'vertical',
    );
    const { bands, offsetOf } = hideLanes(v, new Set(['b', 'c']));
    expect(bands.lanes.map((l) => l.roleId)).toEqual(['a', 'd']);
    expect(bands.lanes[1].left).toBe(bands.lanes[0].left + bands.lanes[0].width);
    expect(offsetOf('d')).toBe(v.lanes[1].width + v.lanes[2].width);
    expect(bands.width).toBe(v.width - offsetOf('d'));
  });

  it('担当の無い工程は、末尾の未割当の帯と一緒に詰める', () => {
    const withFree = computeLaneBands([...nodes, at('n3', null, 540)], roles, 'horizontal');
    const { bands, offsetOf } = hideLanes(withFree, new Set(['b', 'c']));
    expect(bands.lanes.map((l) => l.roleId)).toEqual(['a', 'd', '__unassigned__']);
    expect(offsetOf(null)).toBe(240);
    expect(offsetOf('もう無いロール')).toBe(240);
  });

  it('付箋の場所は、保存する位置と描く位置を行き来できる', () => {
    const { toDrawn, toSaved } = hideLanes(full, new Set(['b', 'c']));
    const note = { x: 300, y: 380, width: 200, height: 90 }; // d の帯
    expect(toDrawn(note)).toEqual({ ...note, y: 140 });
    expect(toSaved(toDrawn(note))).toEqual(note);
    // 隠した帯に置いてあった付箋は、詰めた境目に出す
    expect(toDrawn({ x: 0, y: 200, width: 200, height: 40 })).toEqual({ x: 0, y: 100, width: 200, height: 40 });
    // 帯の外（上・下）
    expect(toDrawn({ x: 0, y: -80, width: 10, height: 10 }).y).toBe(-80);
    expect(toDrawn({ x: 0, y: 600, width: 10, height: 10 }).y).toBe(360);
    expect(toSaved({ x: 0, y: 360, width: 10, height: 10 }).y).toBe(600);
  });

  it('囲みは、隠した帯の厚みだけ縮めて描き、保存するときに戻す', () => {
    const { toDrawn, toSaved } = hideLanes(full, new Set(['b', 'c']));
    const scope = { x: 10, y: 20, width: 400, height: 440 }; // a から d まで
    expect(toDrawn(scope, true)).toEqual({ ...scope, height: 200 });
    expect(toSaved(toDrawn(scope, true), true)).toEqual(scope);
  });

  it('縦向きでは、付箋の横の場所を換算する', () => {
    const v = computeLaneBands([at('n1', 'a', 100, 100), at('n2', 'd', 100, 540)], roles, 'vertical');
    const { toDrawn, toSaved, offsetOf } = hideLanes(v, new Set(['b', 'c']));
    const note = { x: 500, y: 40, width: 60, height: 60 };
    expect(toDrawn(note)).toEqual({ ...note, x: 500 - offsetOf('d') });
    expect(toSaved(toDrawn(note))).toEqual(note);
  });

  it('何も隠さなければ元の帯をそのまま返す', () => {
    const { bands, offsetOf, toDrawn, toSaved } = hideLanes(full, new Set());
    expect(bands).toBe(full);
    expect(offsetOf('d')).toBe(0);
    const note = { x: 1, y: 900, width: 3, height: 4 };
    expect([toDrawn(note), toSaved(note, true)]).toEqual([note, note]);
  });
});

describe('unusedRoleIds（最初に隠しておく帯）', () => {
  const node = (id: string, roleId: string | null, y: number) => ({
    id, roleId, positionX: 22, positionY: y,
  });

  it('工程の無いロールを返す', () => {
    expect(unusedRoleIds({ nodes: [node('n1', 'a', 29), node('n2', 'd', 359)], roles })).toEqual(['b', 'c']);
  });

  it('ロールの付いた工程がまだ無い図では、何も隠さない', () => {
    expect(unusedRoleIds({ nodes: [], roles })).toEqual([]);
    expect(unusedRoleIds({ nodes: [node('n1', null, 29)], roles })).toEqual([]);
  });

  it('工程の role だけが入っているデータでも使っていると見なす', () => {
    expect(
      unusedRoleIds({ nodes: [{ ...node('n1', null, 29), role: { id: 'a' } }], roles: roles.slice(0, 2) }),
    ).toEqual(['b']);
  });

  it('付箋が置いてある空の帯は隠さない（囲みは数えない）', () => {
    const nodes = [node('n1', 'a', 29), node('n2', 'd', 359)];
    const note = { kind: 'STICKY', positionX: 300, positionY: 230, width: 200, height: 90 };
    expect(unusedRoleIds({ nodes, roles, notes: [note] })).toEqual(['b']);
    expect(unusedRoleIds({ nodes, roles, notes: [{ ...note, kind: 'SCOPE' }] })).toEqual(['b', 'c']);
  });

  it('大きさ未設定の付箋は、図に描く大きさの真ん中がある帯に置いてあると見なす', () => {
    const nodes = [node('n1', 'a', 29), node('n2', 'd', 359)];
    // 上端は c（240〜360）の中だが、真ん中（+48）は d に入っている
    const note = { kind: 'STICKY', positionX: 300, positionY: 330, width: null, height: null };
    expect(unusedRoleIds({ nodes, roles, notes: [note] })).toEqual(['b', 'c']);
  });

  it('ひし形の分だけ帯が広がる図でも、付箋のある帯を取り違えない', () => {
    // ひし形は枠（52）より大きく描かれるので、a の帯がその分だけ厚くなる
    const nodes = [{ ...node('n1', 'a', 60), type: 'DECISION' }, node('n2', 'd', 420)];
    const [a, b] = computeLaneBands(
      [{ ...at('n1', 'a', 86), type: 'DECISION' }, at('n2', 'd', 446)], roles, 'horizontal',
    ).lanes;
    expect(a.height).toBeGreaterThan(86 + 26 + 22);
    const note = { kind: 'STICKY', positionX: 300, positionY: b.top - 2 - 45, width: 200, height: 90 };
    expect(unusedRoleIds({ nodes, roles, notes: [note] })).toEqual(['b', 'c']);
  });
});
