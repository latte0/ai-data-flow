/**
 * flow-screen-spread.ts — 工程の横に画面の画像を並べるときの置き場所。React に依存しない純粋関数。
 *
 * 画像を並べると箱が大きくなって重なるので、描くときだけ間隔を広げる。保存した位置は変えない。
 * 時間の流れる向き（横向きなら x）は工程の左端、帯の向きは工程の中心を基準に、
 * 「ここからここまで最低これだけ要る」という条件を集め、足りない分だけ先をずらす。
 */
import {
  DEFAULT_LANE_BANDS_OPTIONS,
  drawnNodeSize,
  type LaneBandsResult,
  type NodeRect,
} from './flow-layout';

export const SHOT_WIDTH = 168;
/** 画像と、その下の画面名を合わせた高さ。 */
export const SHOT_HEIGHT = 122;
/** 箱と画像のすき間。 */
export const SHOT_GAP = 8;

/** 帯の縁・隣の段とのすき間。 */
const CROSS_GAP = 10;
/** 次の工程までの、最低のすき間（矢印を引く分）。 */
const MAIN_GAP = 32;

export interface SpreadNode extends NodeRect {
  roleId: string | null;
  type?: string;
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 広げたあとの to と from の間を、size 以上にする。 */
interface Need {
  from: number;
  to: number;
  size: number;
}

/** 条件を満たす、いちばん小さい広げ方。at は順番を変えないので、back で元に戻せる。 */
export function spreadAxis(needs: readonly Need[]): { at: (v: number) => number; back: (v: number) => number } {
  const points = Array.from(new Set(needs.flatMap((n) => [n.from, n.to]))).sort((a, b) => a - b);
  const shifts: number[] = [];
  const indexOf = new Map(points.map((p, i) => [p, i]));
  const incoming = new Map<number, Need[]>();
  for (const n of needs) incoming.set(n.to, [...(incoming.get(n.to) ?? []), n]);
  points.forEach((p, i) => {
    shifts[i] = Math.max(
      i > 0 ? shifts[i - 1] : 0,
      ...(incoming.get(p) ?? [])
        .filter((n) => n.from < p)
        .map((n) => shifts[indexOf.get(n.from)!] + n.size - (p - n.from)),
    );
  });
  const lastWhere = (test: (i: number) => boolean) => {
    let found = -1;
    for (let i = 0; i < points.length && test(i); i++) found = i;
    return found;
  };
  return {
    at: (v) => v + (shifts[lastWhere((i) => points[i] <= v)] ?? 0),
    back: (v) => {
      const i = lastWhere((k) => points[k] + shifts[k] <= v);
      const moved = v - (shifts[i] ?? 0);
      const next = i + 1 < points.length ? points[i + 1] : Infinity;
      // 広げてできたすき間の中は、すき間のできた座標に戻す
      return Math.min(moved, next);
    },
  };
}

export interface ScreenSpread {
  bands: LaneBandsResult;
  /** 工程の矩形。画像のある工程は、箱と画像を合わせた大きさ。 */
  rects: NodeRect[];
  /** 付箋・画像・囲みの場所。span=true（囲み）は両端を別々に動かす。 */
  toDrawn: <T extends Box>(box: T, span?: boolean) => T;
  toSaved: <T extends Box>(box: T, span?: boolean) => T;
}

export function spreadForScreens({
  nodes,
  bands,
  withScreens,
}: {
  nodes: readonly SpreadNode[];
  bands: LaneBandsResult;
  /** 画像を並べる工程の id */
  withScreens: ReadonlySet<string>;
}): ScreenSpread {
  const horizontal = bands.orientation === 'horizontal';
  const laneOf = (roleId: string | null) =>
    bands.lanes.find((l) => l.roleId === roleId) ??
    bands.lanes.find((l) => l.roleId === DEFAULT_LANE_BANDS_OPTIONS.unassignedLaneId);
  const laneSpan = (lane: LaneBandsResult['lanes'][number]) =>
    horizontal ? { start: lane.top, size: lane.height } : { start: lane.left, size: lane.width };

  const items = nodes.map((n) => {
    const box = drawnNodeSize(n);
    const shown = withScreens.has(n.id);
    const width = shown ? box.width + SHOT_GAP + SHOT_WIDTH : n.width;
    const height = shown ? Math.max(box.height, SHOT_HEIGHT) : n.height;
    return {
      node: n,
      shown,
      width,
      height,
      lane: laneOf(n.roleId),
      start: horizontal ? n.x : n.y,
      length: horizontal ? n.width : n.height,
      unitLength: horizontal ? width : height,
      center: horizontal ? n.y + n.height / 2 : n.x + n.width / 2,
      half: (horizontal ? n.height : n.width) / 2,
      unitCross: horizontal ? Math.max(height, box.height) : Math.max(width, box.width),
    };
  });

  const main: Need[] = [];
  const cross: Need[] = [];
  for (const i of items) {
    if (i.shown) {
      // 箱の端から先をずらすので、右や下にある工程・付箋・囲みの枠に、画像が重ならない
      main.push({ from: i.start, to: i.start + i.length, size: i.unitLength });
      cross.push(
        { from: i.center - i.half, to: i.center, size: i.unitCross / 2 },
        { from: i.center, to: i.center + i.half, size: i.unitCross / 2 },
      );
      if (i.lane) {
        const { start, size } = laneSpan(i.lane);
        const half = i.unitCross / 2 + CROSS_GAP;
        cross.push({ from: start, to: i.center, size: half }, { from: i.center, to: start + size, size: half });
      }
    }
    for (const j of items) {
      if (i === j || !(i.shown || j.shown) || i.start > j.start || i.lane !== j.lane) continue;
      const apart = (i.unitCross + j.unitCross) / 2 + CROSS_GAP;
      if (j.start - i.start >= i.length / 2) {
        if (Math.abs(j.center - i.center) < apart) {
          main.push({ from: i.start, to: j.start, size: i.unitLength + MAIN_GAP });
        }
      } else {
        cross.push({ from: Math.min(i.center, j.center), to: Math.max(i.center, j.center), size: apart });
      }
    }
  }
  const along = spreadAxis(main);
  const across = spreadAxis(cross);

  const rects = items.map(({ node, start, center, width, height }) => {
    const s = along.at(start);
    const c = across.at(center);
    return horizontal
      ? { id: node.id, x: s, y: c - height / 2, width, height }
      : { id: node.id, x: c - width / 2, y: s, width, height };
  });

  const lanes = bands.lanes.map((lane) => {
    const { start, size } = laneSpan(lane);
    const from = across.at(start);
    const length = across.at(start + size) - from;
    return horizontal
      ? { ...lane, top: from, height: length, centerY: from + length / 2 }
      : { ...lane, left: from, width: length, centerX: from + length / 2 };
  });
  const lengthNow = horizontal ? bands.width : bands.height;
  const crossNow = horizontal ? bands.height : bands.width;
  const contentEnd = Math.max(
    along.at(bands.mainStart + lengthNow),
    ...items
      .filter((i) => i.shown)
      .map((i) => along.at(i.start) + i.unitLength + DEFAULT_LANE_BANDS_OPTIONS.contentMargin),
  );
  const crossLength =
    crossNow + bands.lanes.reduce((sum, lane, k) => sum + laneSpan(lanes[k]).size - laneSpan(lane).size, 0);

  const convert = <T extends Box>(way: 'at' | 'back', box: T, span?: boolean): T => {
    const [pos, size, mid, thick] = horizontal
      ? [box.x, box.width, box.y, box.height]
      : [box.y, box.height, box.x, box.width];
    const s = along[way](pos);
    const c = span ? across[way](mid) : across[way](mid + thick / 2) - thick / 2;
    const nextSize = span ? along[way](pos + size) - s : size;
    const nextThick = span ? across[way](mid + thick) - c : thick;
    return horizontal
      ? { ...box, x: s, y: c, width: nextSize, height: nextThick }
      : { ...box, x: c, y: s, width: nextThick, height: nextSize };
  };

  return {
    bands: {
      ...bands,
      lanes,
      ...(horizontal
        ? { width: contentEnd - bands.mainStart, height: crossLength }
        : { height: contentEnd - bands.mainStart, width: crossLength }),
    },
    rects,
    toDrawn: (box, span) => convert('at', box, span),
    toSaved: (box, span) => convert('back', box, span),
  };
}
