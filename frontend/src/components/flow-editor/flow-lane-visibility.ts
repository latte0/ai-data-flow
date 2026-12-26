/**
 * flow-lane-visibility.ts — 図に出さないロール（レーン）があるときの描き方。React に依存しない純粋関数。
 *
 * 工程の位置は「全部の帯を出した図」の座標で保存している（全員で共有）。帯を隠すかどうかは
 * 見る人ごとに違うので、保存値は変えず、描くときだけ隠した帯の厚みを詰める。
 */
import {
  computeLaneBands,
  orientationFromPositions,
  DEFAULT_LANE_BANDS_OPTIONS,
  type LaneBandsResult,
  type LayoutRole,
} from './flow-layout';
import { annotationSizeOf } from './flow-notes-follow';

export interface HiddenLanes {
  /** 隠した帯を抜いて詰めた帯。 */
  bands: LaneBandsResult;
  /** そのロールの工程を手前へずらす量。描く位置 = 保存する位置 - offset。 */
  offsetOf: (roleId?: string | null) => number;
  /**
   * 付箋・画像・囲みの場所を、保存する位置から描く位置へ / その逆へ直す。
   * span=true（囲み）は両端を別々に直すので、隠した帯をまたぐ分だけ厚みが変わる。
   */
  toDrawn: <T extends Box>(box: T, span?: boolean) => T;
  toSaved: <T extends Box>(box: T, span?: boolean) => T;
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 帯から hidden を抜き、その厚みだけ後ろの帯を手前へ詰める。隠すのは工程の無い帯だけにすること。 */
export function hideLanes(full: LaneBandsResult, hidden: ReadonlySet<string>): HiddenLanes {
  if (!full.lanes.some((l) => hidden.has(l.roleId))) {
    return { bands: full, offsetOf: () => 0, toDrawn: (b) => b, toSaved: (b) => b };
  }
  const isHorizontal = full.orientation === 'horizontal';
  const offsets = new Map<string, number>();
  const lanes: LaneBandsResult['lanes'] = [];
  /** 帯ごとの、保存する位置での始まりと厚み・それより手前で抜いた量。 */
  const slots: Array<{ start: number; size: number; before: number; hidden: boolean }> = [];
  let removed = 0;
  for (const lane of full.lanes) {
    const size = isHorizontal ? lane.height : lane.width;
    const isHidden = hidden.has(lane.roleId);
    offsets.set(lane.roleId, removed);
    slots.push({ start: isHorizontal ? lane.top : lane.left, size, before: removed, hidden: isHidden });
    if (isHidden) {
      removed += size;
      continue;
    }
    lanes.push({
      ...lane,
      index: lanes.length,
      ...(isHorizontal
        ? { top: lane.top - removed, centerY: lane.centerY - removed }
        : { left: lane.left - removed, centerX: lane.centerX - removed }),
    });
  }
  // 担当の無い工程・知らないロールの工程は、末尾の「未割当」の帯に入る
  const last = offsets.get(DEFAULT_LANE_BANDS_OPTIONS.unassignedLaneId) ?? removed;

  const drawnAt = (v: number) => {
    const slot = slots.find((s) => v < s.start + s.size);
    if (!slot) return v - removed;
    return slot.hidden ? Math.min(v, slot.start) - slot.before : v - slot.before;
  };
  const savedAt = (v: number) => {
    const slot = slots.find((s) => !s.hidden && v < s.start - s.before + s.size);
    return v + (slot ? slot.before : removed);
  };
  const convert = <T extends Box>(at: (v: number) => number, box: T, span?: boolean): T => {
    const [pos, size] = isHorizontal ? [box.y, box.height] : [box.x, box.width];
    if (span) {
      const start = at(pos);
      const length = at(pos + size) - start;
      return isHorizontal ? { ...box, y: start, height: length } : { ...box, x: start, width: length };
    }
    const next = at(pos + size / 2) - size / 2;
    return isHorizontal ? { ...box, y: next } : { ...box, x: next };
  };

  return {
    bands: {
      ...full,
      lanes,
      ...(isHorizontal ? { height: full.height - removed } : { width: full.width - removed }),
    },
    offsetOf: (roleId) => (roleId ? offsets.get(roleId) : undefined) ?? last,
    toDrawn: (box, span) => convert(drawnAt, box, span),
    toSaved: (box, span) => convert(savedAt, box, span),
  };
}

interface PlacedNode {
  id: string;
  type?: string;
  roleId?: string | null;
  role?: { id: string } | null;
  positionX?: number;
  positionY?: number;
  width?: number | null;
  height?: number | null;
}

interface PlacedNote {
  kind: string;
  positionX: number;
  positionY: number;
  width?: number | null;
  height?: number | null;
}

/** 工程が入っているロールの id。 */
export function usedRoleIds(nodes: readonly PlacedNode[]): string[] {
  return Array.from(new Set(nodes.map((n) => n.roleId ?? n.role?.id).filter((id): id is string => !!id)));
}

/**
 * 図で使っていないロール。まだ表示を選んでいないフローでは、これを隠して開く。
 * 付箋が置いてある帯は使っていると見なす。担当の付いた工程がまだ無い図では何も隠さない。
 */
export function unusedRoleIds({
  nodes,
  roles,
  notes = [],
  laneHeights,
}: {
  nodes: readonly PlacedNode[];
  roles: readonly LayoutRole[];
  notes?: readonly PlacedNote[];
  laneHeights?: Record<string, number> | null;
}): string[] {
  const used = new Set(usedRoleIds(nodes));
  if (!roles.some((r) => used.has(r.id))) return [];

  const placed = nodes.map((n) => {
    const width = n.width || 156;
    const height = n.height || 52;
    return {
      id: n.id,
      roleId: n.roleId ?? n.role?.id ?? null,
      x: (n.positionX ?? 0) + width / 2,
      y: (n.positionY ?? 0) + height / 2,
      width,
      height,
      type: n.type,
    };
  });
  const orientation = orientationFromPositions(placed, roles.map((r) => r.id)) ?? 'horizontal';
  const { lanes } = computeLaneBands(placed, [...roles], orientation, {
    laneHeightOverrides: laneHeights ?? {},
  });
  for (const note of notes) {
    if (note.kind === 'SCOPE') continue;
    const { w, h } = annotationSizeOf(note);
    const cross = orientation === 'horizontal' ? note.positionY + h / 2 : note.positionX + w / 2;
    const lane = lanes.find((l) => {
      const start = orientation === 'horizontal' ? l.top : l.left;
      return cross >= start && cross < start + (orientation === 'horizontal' ? l.height : l.width);
    });
    if (lane) used.add(lane.roleId);
  }
  return roles.filter((r) => !used.has(r.id)).map((r) => r.id);
}
