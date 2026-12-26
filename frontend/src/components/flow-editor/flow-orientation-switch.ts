/**
 * flow-orientation-switch.ts — 業務フローの縦横を切り替えるときの位置の計算。React に依存しない純粋関数。
 *
 * 矢印から並べ直すと、手で作った並びが切り替えのたびに失われる。ここでは「前後の列」と
 * 「帯の中の段」の順番と間隔を保ち、工程の幅と高さの違いの分だけ間隔を取り直す。
 * （工程は回転せず横長のままなので、x と y を入れ替えるだけでは重なる）
 */
import {
  computeLaneBands,
  drawnNodeSize,
  DEFAULT_LANE_BANDS_OPTIONS,
  DEFAULT_LAYOUT_OPTIONS,
  type FlowOrientation,
  type HandleSide,
  type LaneBandsResult,
  type LayoutRole,
} from './flow-layout';
import { clearOfNodes, isOnNode, type NotePatch, type NoteRect, type Point } from './flow-notes-follow';

export interface SwitchNode {
  id: string;
  roleId?: string | null;
  type?: string;
  /** 左上の座標と枠の大きさ。 */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SwitchResult {
  /** 切り替えたあとの左上の座標。 */
  positions: Map<string, Point>;
  /** 切り替えたあとの帯。 */
  bands: LaneBandsResult;
  /** 付箋や画像の中心の移り先。帯の外の点は、帯からの距離を保つ。 */
  mapPoint: (center: Point) => Point;
}

/** この幅までのずれは、そろえるつもりだったと見なす。 */
const SNAP = 12;
/** 同じ段に並ぶ工程どうしの最低のすき間。 */
const MIN_GAP = 24;
/** 前後が離れていて重なる心配の無い段どうしの間隔を、縦の図で広げる割合。 */
const LOOSE = 1.5;

interface Item {
  id: string;
  lane: string;
  /** 時間軸 / 帯の向きの中心。 */
  main: number;
  cross: number;
  oldMain: number;
  newMain: number;
  oldCross: number;
  newCross: number;
  /** 描く大きさ（ひし形は枠より大きい）での、新しい向きの時間軸方向の長さ。 */
  drawnMain: number;
  col: number;
  row: number;
}

/** 間隔の移し替え。重なっていた分は大きさの比で、すき間は q 倍で移す（逆向きに通すと元に戻る）。 */
const carry = (d: number, oldSize: number, newSize: number, q: number) =>
  d >= oldSize ? newSize + (d - oldSize) * q : (d * newSize) / oldSize;

const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;

/** 折れ線で写す。両端の外は slope の傾きで伸ばす。 */
function along(points: Array<[number, number]>, v: number, slope: number): number {
  const first = points[0];
  const last = points[points.length - 1];
  if (v <= first[0]) return first[1] + (v - first[0]) * slope;
  if (v >= last[0]) return last[1] + (v - last[0]) * slope;
  const i = points.findIndex((p) => p[0] >= v);
  const [a, b] = [points[i - 1], points[i]];
  return b[0] === a[0] ? b[1] : a[1] + ((v - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
}

export function switchOrientation({
  nodes,
  roles,
  laneHeights = {},
  from,
  to,
}: {
  nodes: readonly SwitchNode[];
  roles: readonly LayoutRole[];
  laneHeights?: Record<string, number> | null;
  from: FlowOrientation;
  to: FlowOrientation;
}): SwitchResult {
  const toVertical = to === 'vertical';
  const gapRatio = toVertical
    ? DEFAULT_LAYOUT_OPTIONS.verticalLabelGap / DEFAULT_LAYOUT_OPTIONS.edgeLabelGap
    : DEFAULT_LAYOUT_OPTIONS.edgeLabelGap / DEFAULT_LAYOUT_OPTIONS.verticalLabelGap;
  const loose = toVertical ? LOOSE : 1 / LOOSE;
  const overrides = laneHeights ?? {};
  const known = new Set(roles.map((r) => r.id));
  const bandsOf = (list: readonly SwitchNode[], orientation: FlowOrientation) =>
    computeLaneBands(
      list.map((n) => ({ ...n, x: n.x + n.width / 2, y: n.y + n.height / 2 })),
      [...roles],
      orientation,
      { laneHeightOverrides: overrides },
    );
  const span = (l: LaneBandsResult['lanes'][number], orientation: FlowOrientation) =>
    orientation === 'horizontal' ? { start: l.top, size: l.height } : { start: l.left, size: l.width };

  const items: Item[] = nodes.map((n) => {
    const drawn = drawnNodeSize(n);
    const cx = n.x + n.width / 2;
    const cy = n.y + n.height / 2;
    return {
      id: n.id,
      lane: n.roleId && known.has(n.roleId) ? n.roleId : DEFAULT_LANE_BANDS_OPTIONS.unassignedLaneId,
      ...(toVertical
        ? { main: cx, cross: cy, oldMain: n.width, newMain: n.height, oldCross: drawn.height, newCross: drawn.width, drawnMain: drawn.height }
        : { main: cy, cross: cx, oldMain: n.height, newMain: n.width, oldCross: drawn.width, newCross: drawn.height, drawnMain: drawn.width }),
      col: 0,
      row: 0,
    };
  });

  // --- 前後の列 ---
  const cols: Item[][] = [];
  for (const it of [...items].sort((a, b) => a.main - b.main)) {
    const cur = cols[cols.length - 1];
    if (cur && it.main - cur[0].main <= SNAP) cur.push(it);
    else cols.push([it]);
    it.col = cols.length - 1;
  }

  // --- 帯の中の段。同じ列の工程は、近くても別の段にする ---
  const rowsOf = new Map<string, Item[][]>();
  for (const it of [...items].sort((a, b) => a.cross - b.cross)) {
    const rows = rowsOf.get(it.lane) ?? [];
    rowsOf.set(it.lane, rows);
    let i = rows.findIndex((r) => it.cross - r[0].cross <= SNAP && !r.some((o) => o.col === it.col));
    if (i < 0) i = rows.push([it]) - 1;
    rows[i].push(...(rows[i][0] === it ? [] : [it]));
    it.row = i;
  }

  // --- 列の新しい中心 ---
  const max = (list: Item[], k: 'oldMain' | 'newMain' | 'oldCross' | 'newCross') => Math.max(...list.map((i) => i[k]));
  const colOld = cols.map((c) => mean(c.map((i) => i.main)));
  const colNew: number[] = [];
  cols.forEach((c, k) => {
    if (k === 0) {
      colNew[0] = colOld[0] - max(c, 'oldMain') / 2 + max(c, 'newMain') / 2;
      return;
    }
    const prev = cols[k - 1];
    colNew[k] =
      colNew[k - 1] +
      carry(
        colOld[k] - colOld[k - 1],
        (max(prev, 'oldMain') + max(c, 'oldMain')) / 2,
        (max(prev, 'newMain') + max(c, 'newMain')) / 2,
        gapRatio,
      );
    // 同じ帯の同じ段に並ぶ工程とは、大きさが違っても重ねない
    for (const it of c) {
      for (const o of rowsOf.get(it.lane)![it.row]) {
        if (o.col < k) colNew[k] = Math.max(colNew[k], colNew[o.col] + (o.drawnMain + it.drawnMain) / 2 + MIN_GAP);
      }
    }
  });

  // --- 段の新しい中心（帯の先頭の段を 0 とする） ---
  const conflict = (a: Item, b: Item) =>
    Math.abs(colNew[a.col] - colNew[b.col]) < (a.drawnMain + b.drawnMain) / 2;
  const rowOld = new Map<string, number[]>();
  const rowNew = new Map<string, number[]>();
  for (const [lane, rows] of Array.from(rowsOf)) {
    const old = rows.map((r) => mean(r.map((i) => i.cross)));
    /** 段 j から段 k までに最低限要る間隔。 */
    const need = (j: number, k: number) => {
      const d = Math.max(0, old[k] - old[j]);
      const half = (key: 'oldCross' | 'newCross') => (max(rows[j], key) + max(rows[k], key)) / 2;
      let min = k === j + 1 ? Math.min(d * loose, carry(d, half('oldCross'), half('newCross'), 1)) : 0;
      for (const a of rows[j]) {
        for (const b of rows[k]) {
          if (!conflict(a, b)) continue;
          const size = (a.newCross + b.newCross) / 2;
          min = Math.max(min, size + DEFAULT_LAYOUT_OPTIONS.verticalGap, carry(d, (a.oldCross + b.oldCross) / 2, size, 1));
        }
      }
      return min;
    };
    // 前から詰めた位置と後ろから詰めた位置の真ん中を取る（片側に寄せない）
    const early = rows.map(() => 0);
    for (let k = 1; k < rows.length; k++) {
      for (let j = 0; j < k; j++) early[k] = Math.max(early[k], early[j] + need(j, k));
    }
    const late = rows.map(() => Math.max(...early));
    for (let j = rows.length - 2; j >= 0; j--) {
      for (let k = j + 1; k < rows.length; k++) late[j] = Math.min(late[j], late[k] - need(j, k));
    }
    rowOld.set(lane, old);
    rowNew.set(lane, early.map((e, i) => (e + late[i]) / 2));
  }

  // --- 帯を順に積み、段を帯の中へ置く ---
  const pad = DEFAULT_LANE_BANDS_OPTIONS.lanePadding;
  const oldBands = bandsOf(nodes, from);
  let start = 0;
  const crossPoints = new Map<string, Array<[number, number]>>();
  for (const lane of oldBands.lanes) {
    const old = span(lane, from);
    const rows = rowsOf.get(lane.roleId) ?? [];
    const o = rowOld.get(lane.roleId) ?? [];
    const n = rowNew.get(lane.roleId) ?? [];
    const edges = (pos: number[], key: 'oldCross' | 'newCross') => ({
      lo: Math.min(...rows.map((r, i) => pos[i] - max(r, key) / 2)),
      hi: Math.max(...rows.map((r, i) => pos[i] + max(r, key) / 2)),
    });
    const oldEdge = edges(o, 'oldCross');
    const newEdge = edges(n, 'newCross');
    const extent = rows.length ? newEdge.hi - newEdge.lo : 0;
    const role = roles.find((r) => r.id === lane.roleId);
    const size = Math.max(
      DEFAULT_LANE_BANDS_OPTIONS.minLaneHeight,
      role?.laneHeight ?? 0,
      overrides[lane.roleId] ?? 0,
      rows.length ? extent + pad * 2 : 0,
    );
    if (rows.length) {
      // 帯の中で上寄り・下寄りに置いてあれば、その寄り方も保つ
      const lead = Math.max(0, oldEdge.lo - old.start);
      const tail = Math.max(0, old.start + old.size - oldEdge.hi);
      const free = size - extent;
      const before = Math.min(free - pad, Math.max(pad, lead + tail > 0 ? (free * lead) / (lead + tail) : free / 2));
      const shift = start + before - newEdge.lo;
      n.forEach((v, i) => (n[i] = v + shift));
    }
    crossPoints.set(lane.roleId, [[old.start, start], ...o.map((v, i): [number, number] => [v, n[i]]), [old.start + old.size, start + size]]);
    start += size;
  }

  const positions = new Map<string, Point>();
  const moved = nodes.map((node, i) => {
    const it = items[i];
    const main = colNew[it.col];
    const cross = rowNew.get(it.lane)![it.row];
    const p = {
      x: Math.round((toVertical ? cross : main) - node.width / 2),
      y: Math.round((toVertical ? main : cross) - node.height / 2),
    };
    positions.set(node.id, p);
    return { ...node, ...p };
  });

  return {
    positions,
    bands: bandsOf(moved, to),
    mapPoint: (center) => {
      const main = toVertical ? center.x : center.y;
      const cross = toVertical ? center.y : center.x;
      const lanes = oldBands.lanes;
      const lane =
        lanes.find((l) => cross <= span(l, from).start + span(l, from).size) ?? lanes[lanes.length - 1];
      if (!lane || cols.length === 0) return { x: center.y, y: center.x };
      const m = along(colOld.map((v, i): [number, number] => [v, colNew[i]]), main, gapRatio);
      const c = along(crossPoints.get(lane.roleId)!, cross, 1);
      return toVertical ? { x: c, y: m } : { x: m, y: c };
    },
  };
}

/** 囲みと工程の間に最低限あける幅。 */
const SCOPE_MIN_PAD = 12;

/**
 * 付箋・コメント・アイコン・画像・囲みの移り先。
 * 囲みは中に入っていた工程に合わせ直す。そのほかは近くの工程との並びを保ち、
 * 重なっていなかったものが工程に重なるときは外へ出す（工程は横長のままなので起きる）。
 */
export function switchNotes(
  notes: readonly NoteRect[],
  nodes: ReadonlyArray<{ id: string; x: number; y: number; width: number; height: number }>,
  { positions, mapPoint }: Pick<SwitchResult, 'positions' | 'mapPoint'>,
): NotePatch[] {
  const before = nodes.map(({ id, x, y, width, height }) => ({ id, x, y, width, height }));
  const after = before.map((n) => ({ ...n, ...positions.get(n.id) }));
  return notes.map((note) => {
    if (note.scope) {
      const inside = before.flatMap((n, i) => {
        const cx = n.x + n.width / 2;
        const cy = n.y + n.height / 2;
        return cx >= note.x && cx <= note.x + note.width && cy >= note.y && cy <= note.y + note.height ? [i] : [];
      });
      if (inside.length > 0) {
        const box = (list: typeof before) => ({
          left: Math.min(...inside.map((i) => list[i].x)),
          top: Math.min(...inside.map((i) => list[i].y)),
          right: Math.max(...inside.map((i) => list[i].x + list[i].width)),
          bottom: Math.max(...inside.map((i) => list[i].y + list[i].height)),
        });
        const o = box(before);
        const n = box(after);
        const pad = (v: number) => Math.max(SCOPE_MIN_PAD, v);
        const left = n.left - pad(o.top - note.y);
        const top = n.top - pad(o.left - note.x);
        return {
          id: note.id,
          positionX: Math.round(left),
          positionY: Math.round(top),
          width: Math.round(n.right + pad(note.y + note.height - o.bottom) - left),
          height: Math.round(n.bottom + pad(note.x + note.width - o.right) - top),
        };
      }
    }
    const c = mapPoint({ x: note.x + note.width / 2, y: note.y + note.height / 2 });
    const moved = { ...note, x: c.x - note.width / 2, y: c.y - note.height / 2 };
    const p = note.scope || isOnNode(note, before) ? moved : clearOfNodes(moved, after);
    return { id: note.id, positionX: Math.round(p.x), positionY: Math.round(p.y) };
  });
}

/** 手で決めた矢印の辺を、図と一緒に回す（右⇔下・左⇔上）。 */
export function swapHandleSide(side: string | null | undefined): HandleSide | null {
  const swapped: Record<string, HandleSide> = { right: 'bottom', bottom: 'right', left: 'top', top: 'left' };
  return (side && swapped[side]) || null;
}

/** いま置いてある場所の控え。切り替えで大きさが変わるのは囲みだけなので、ほかは場所だけ控える。 */
export function notePlaces(notes: readonly NoteRect[]): NotePatch[] {
  return notes.map((n) => ({
    id: n.id,
    positionX: n.x,
    positionY: n.y,
    ...(n.scope ? { width: n.width, height: n.height } : {}),
  }));
}

/** 直前の縦横切り替えで、何をどこからどこへ動かしたか。 */
export interface SwitchMemo {
  to: FlowOrientation;
  nodes: Array<{ id: string; roleId?: string | null; before: Point; after: Point }>;
  /** 付箋・コメント・アイコン・囲み・画像。 */
  notes: Array<{ before: NotePatch; after: NotePatch }>;
}

const same = (a: number | undefined, b: number | undefined) =>
  a === undefined || (b !== undefined && Math.abs(a - b) < 0.5);

/**
 * 切り替えたあと工程を動かさずに戻すときは、計算し直さず、切り替える前の場所をそのまま返す。
 * notes には、切り替えてから動かしていないものだけを入れる。使えないときは null。
 */
export function restoreBeforeSwitch(
  memo: SwitchMemo | null,
  current: FlowOrientation,
  nodes: ReadonlyArray<{ id: string; roleId?: string | null; x: number; y: number }>,
  notes: readonly NotePatch[],
): { positions: Map<string, Point>; notes: NotePatch[] } | null {
  if (!memo || memo.to !== current || memo.nodes.length !== nodes.length) return null;
  const byId = new Map(memo.nodes.map((n) => [n.id, n]));
  for (const n of nodes) {
    const m = byId.get(n.id);
    if (!m || (m.roleId ?? null) !== (n.roleId ?? null) || !same(m.after.x, n.x) || !same(m.after.y, n.y)) return null;
  }
  const now = new Map(notes.map((n) => [n.id, n]));
  return {
    positions: new Map(memo.nodes.map((n) => [n.id, n.before])),
    notes: memo.notes
      .filter(({ after }) => {
        const n = now.get(after.id);
        return (
          n && same(after.positionX, n.positionX) && same(after.positionY, n.positionY) &&
          same(after.width, n.width) && same(after.height, n.height)
        );
      })
      .map((n) => n.before),
  };
}
