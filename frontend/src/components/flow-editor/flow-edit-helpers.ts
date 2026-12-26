/**
 * flow-edit-helpers.ts — スイムレーンエディタの編集操作まわりの純粋関数。
 * React / @xyflow に依存しない（単体テスト可能）。SwimlaneCanvas とフローページが共有する。
 */

import { DEFAULT_LANE_BANDS_OPTIONS } from './flow-layout';

export type HelperOrientation = 'horizontal' | 'vertical';

/** 整形（一括位置保存）の 1 ノード分。roleId は意図的に持たない。 */
export interface TidyPositionPatch {
  id: string;
  positionX: number;
  positionY: number;
  order?: number;
}

/**
 * computeFlowLayout の結果（中心座標）を一括保存ペイロード（左上基準）へ変換する。
 *
 * roleId は送らない: 整形はノードのロールを変えない。以前は「roles に無い roleId は null」
 * として送っていたため、表示フィルタで隠しているだけのロールのノードが整形/縦横切替の
 * たびに DB 上で未割当（role_id = NULL）へ書き換わっていた。
 * 現在値と変わらない行（0.5px 未満の差・order 同値）は送らない。
 */
export function layoutToPositionPatches(
  layoutNodes: Array<{
    id: string;
    x: number;
    y: number;
    width: number;
    height: number;
    order?: number;
  }>,
  currentNodes: Array<{
    id: string;
    positionX?: number | null;
    positionY?: number | null;
    order?: number;
  }>,
): TidyPositionPatch[] {
  const curById = new Map(currentNodes.map((n) => [n.id, n]));
  const near = (a: number | null | undefined, b: number) =>
    typeof a === 'number' && Math.abs(a - b) < 0.5;
  const out: TidyPositionPatch[] = [];
  for (const pn of layoutNodes) {
    const patch: TidyPositionPatch = {
      id: pn.id,
      positionX: pn.x - pn.width / 2,
      positionY: pn.y - pn.height / 2,
      ...(typeof pn.order === 'number' ? { order: pn.order } : {}),
    };
    const cur = curById.get(pn.id);
    if (
      cur &&
      near(cur.positionX, patch.positionX) &&
      near(cur.positionY, patch.positionY) &&
      (patch.order === undefined || cur.order === patch.order)
    ) {
      continue;
    }
    out.push(patch);
  }
  return out;
}

/**
 * ノード（左上座標 + サイズ）を、指定レーン帯の内側へ移した左上座標を返す。
 * 時間軸方向の座標は維持し、レーン横断方向だけ動かす（帯の中央へ）。
 * 既にノード全体が帯の内側に収まっていれば動かさない。
 * horizontal: 帯は Y 方向 [start, start+thickness] / vertical: 帯は X 方向。
 */
export function positionInLane(
  node: { x: number; y: number; width: number; height: number },
  lane: { start: number; thickness: number },
  orientation: HelperOrientation,
): { positionX: number; positionY: number } {
  const isHorizontal = orientation === 'horizontal';
  const cross = isHorizontal ? node.y : node.x;
  const size = isHorizontal ? node.height : node.width;
  const inside = cross >= lane.start && cross + size <= lane.start + lane.thickness;
  const nextCross = inside ? cross : lane.start + lane.thickness / 2 - size / 2;
  return isHorizontal
    ? { positionX: node.x, positionY: nextCross }
    : { positionX: nextCross, positionY: node.y };
}

/**
 * 接続線 source→target の途中に挿入する新ノードの order（整数）と、空きを作るために
 * 後ろへずらす既存ノードの新 order を返す。
 *
 * FlowNode.order は Int。以前は (source+target)/2 を送っており、隣接 order（0 と 1）で
 * 0.5 になって保存が失敗していた。新ノードは常に source.order + 1 とし、その値を既に
 * 使っているノードがある場合だけ、order >= newOrder のノードを 1 ずつ後ろへずらす。
 */
export function planInsertOrder(
  nodes: Array<{ id: string; order?: number }>,
  sourceId: string,
  _targetId: string,
): { newOrder: number; shifts: Array<{ id: string; order: number }> } {
  const orderOf = (n: { order?: number }) =>
    typeof n.order === 'number' && Number.isFinite(n.order) ? Math.round(n.order) : 0;
  const source = nodes.find((n) => n.id === sourceId);
  const newOrder = (source ? orderOf(source) : 0) + 1;
  const occupied = nodes.some((n) => orderOf(n) === newOrder);
  const shifts = occupied
    ? nodes
        .filter((n) => orderOf(n) >= newOrder)
        .map((n) => ({ id: n.id, order: orderOf(n) + 1 }))
    : [];
  return { newOrder, shifts };
}

/**
 * props 由来のノード配列（next）へ再同期するとき、React Flow 側が持っていた一時状態
 * （選択 / ドラッグ中の位置）を引き継ぐ。next は selected を持たないため、素直に置き換えると
 * 保存や Undo 捕捉のたびに選択が外れ、ドラッグ中のノードが保存済み座標へ巻き戻る。
 */
export function mergeResyncedNodes<
  T extends {
    id: string;
    position: { x: number; y: number };
    selected?: boolean;
    dragging?: boolean;
  },
>(prev: T[], next: T[]): T[] {
  const prevById = new Map(prev.map((n) => [n.id, n]));
  return next.map((n) => {
    const p = prevById.get(n.id);
    if (!p) return n;
    if (p.dragging) {
      return { ...n, position: p.position, dragging: true, ...(p.selected ? { selected: true } : {}) };
    }
    if (p.selected) return { ...n, selected: true };
    return n;
  });
}

/** キー入力を奪ってはいけない入力系タグか（Delete/Backspace ショートカットの除外判定）。 */
export function isEditableTagName(tagName: string | undefined | null): boolean {
  if (!tagName) return false;
  const t = tagName.toUpperCase();
  return t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT';
}

/** イベントターゲットが入力系（INPUT/TEXTAREA/SELECT/contentEditable）か。 */
export function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as (HTMLElement & { isContentEditable?: boolean }) | null;
  if (!el || typeof el !== 'object') return false;
  return isEditableTagName(el.tagName) || el.isContentEditable === true;
}

/**
 * 接続辺が固定されている矢印を「自動」（null）へ戻すためのパッチ。
 * 既に自動の矢印は含めない（整形の連打で無駄な保存をしない）。
 */
export function edgesToAutoHandles(
  edges: Array<{ id: string; sourceHandle?: string | null; targetHandle?: string | null }>,
): Array<{ id: string; sourceHandle: null; targetHandle: null }> {
  return edges
    .filter((e) => e.sourceHandle || e.targetHandle)
    .map((e) => ({ id: e.id, sourceHandle: null, targetHandle: null }));
}

/** 詳細（子）フローを持てるノード種別か（サーバの FlowNodeEntity.isBusinessBlock と同じ）。 */
export function supportsChildFlow(type: string): boolean {
  return type === 'PROCESS' || type === 'DECISION';
}

/** computeLaneBands が未割当レーンに付ける ID。 */
const UNASSIGNED_LANE_ID = '__unassigned__';
/** 未割当レーンがまだ無いときに見込む厚み（computeLaneBands の最小厚と同じ）。 */
const NEW_LANE_THICKNESS = DEFAULT_LANE_BANDS_OPTIONS.minLaneHeight;

/**
 * ロール（null は未割当）のレーンがクロス軸方向に占める範囲。
 * 未割当レーンは未割当ノードがあるときだけ描かれるため、まだ無ければ最後のレーンの次の場所を返す。
 */
export function laneSlotFor(
  lanes: Array<{ roleId: string; top: number; height: number; left?: number; width?: number }>,
  roleId: string | null,
  orientation: HelperOrientation,
): { start: number; thickness: number } | null {
  const slotOf = (lane: (typeof lanes)[number]) =>
    orientation === 'horizontal'
      ? { start: lane.top, thickness: lane.height }
      : { start: lane.left ?? 0, thickness: lane.width ?? 0 };
  const lane = lanes.find((l) => l.roleId === (roleId ?? UNASSIGNED_LANE_ID));
  if (lane) return slotOf(lane);
  if (roleId !== null || lanes.length === 0) return null;
  const last = slotOf(lanes[lanes.length - 1]);
  return { start: last.start + last.thickness, thickness: NEW_LANE_THICKNESS };
}

type InformationDirection = 'INPUT' | 'OUTPUT';

/** プロパティパネルの入力欄の値。roleId の空文字は「（未割当）」。 */
export interface NodeFormValues {
  label: string;
  type: string;
  roleId: string;
  processingTime: string;
  handledCount: string;
  supplement: string;
  inputIds: string[];
  outputIds: string[];
}

export function nodeFormValues(node: {
  label?: string | null;
  type?: string;
  roleId?: string | null;
  role?: { id: string } | null;
  processingTime?: string | null;
  handledCount?: string | null;
  supplement?: string | null;
  informationLinks?: Array<{
    informationTypeId: string;
    direction: InformationDirection;
    order: number;
  }>;
}): NodeFormValues {
  const idsOf = (direction: InformationDirection) =>
    (node.informationLinks ?? [])
      .filter((l) => l.direction === direction)
      .sort((a, b) => a.order - b.order)
      .map((l) => l.informationTypeId);
  return {
    label: node.label ?? '',
    type: node.type ?? 'PROCESS',
    roleId: node.roleId ?? node.role?.id ?? '',
    processingTime: node.processingTime ?? '',
    handledCount: node.handledCount ?? '',
    supplement: node.supplement ?? '',
    inputIds: idsOf('INPUT'),
    outputIds: idsOf('OUTPUT'),
  };
}

export interface NodeFormPatch {
  label?: string;
  type?: string;
  /** null は割当を外す。 */
  roleId?: string | null;
  processingTime?: string;
  handledCount?: string;
  supplement?: string;
}

/**
 * プロパティパネルで利用者が触った項目（edits）のうち、保存済みの値（saved）と違うものだけを
 * 送る内容にする。パネルを開いたままの間にキャンバスや他の人が変えた項目を、古い値で戻さないため。
 */
export function planNodeFormSave(
  edits: Partial<NodeFormValues>,
  saved: NodeFormValues,
): {
  patch: NodeFormPatch | null;
  links: Array<{ informationTypeId: string; direction: InformationDirection; order: number }> | null;
} {
  const patch: NodeFormPatch = {};
  for (const key of ['label', 'type', 'processingTime', 'handledCount', 'supplement'] as const) {
    const value = edits[key];
    if (value !== undefined && value !== saved[key]) patch[key] = value;
  }
  if (edits.roleId !== undefined && edits.roleId !== saved.roleId) {
    patch.roleId = edits.roleId || null;
  }

  const inputIds = edits.inputIds ?? saved.inputIds;
  const outputIds = edits.outputIds ?? saved.outputIds;
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((id, i) => id === b[i]);
  const linksChanged = !same(inputIds, saved.inputIds) || !same(outputIds, saved.outputIds);
  const toLinks = (ids: string[], direction: InformationDirection) =>
    ids.map((informationTypeId, order) => ({ informationTypeId, direction, order }));

  return {
    patch: Object.keys(patch).length > 0 ? patch : null,
    links: linksChanged ? [...toLinks(inputIds, 'INPUT'), ...toLinks(outputIds, 'OUTPUT')] : null,
  };
}
