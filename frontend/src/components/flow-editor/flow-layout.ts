/**
 * flow-layout.ts — 業務フロー スイムレーンの決定論的レイアウトエンジン
 *
 * 設計原則:
 *   ノードの「真実」は (ロール = レーン, order = 時系列上の位置) という構造であり、
 *   ピクセル座標ではない。座標はこの純粋関数が構造から一意に算出する。
 *   背景レーン・ヘッダー・ノードは全て computeFlowLayout の返り値という
 *   「単一の座標源」から描かれるため、旧実装の「3つの非同期レンダラーが
 *   別々の座標系でズレる」バグが構造的に発生しない。
 *
 * 時間軸（タイムライン）は各ノードの `order`（昇順）で駆動される。
 * ユーザーがノードを時間軸方向にドラッグして order を変えると並びが追従する
 * （= ORDER ベースのタイムライン）。ロール = レーン。
 *
 * orientation:
 *   - horizontal: レーンは横帯を上→下に積層（ロール毎）。時間は左→右（order が増えると x が増える）。
 *   - vertical:   レーンは縦列を左→右に並置（ロール毎）。時間は上→下（order が増えると y が増える）。
 *
 * React / @xyflow に一切依存しない（単体テスト可能）。
 */

// ===========================================
// 型定義
// ===========================================

export type LayoutNodeType =
  | 'START'
  | 'END'
  | 'PROCESS'
  | 'DECISION'
  | 'SYSTEM_INTEGRATION'
  | 'MANUAL_OPERATION'
  | 'DATA_STORE';

export type FlowOrientation = 'horizontal' | 'vertical';

export interface LayoutInputNode {
  id: string;
  type?: string;
  /** 所属ロール（スイムレーン）。未指定なら「未割当」レーンへ。 */
  roleId?: string | null;
  /** 時系列上の位置。昇順でタイムライン軸が決まる。 */
  order?: number;
  /**
   * このノード個別の描画幅。未指定なら opt.nodeWidth を使う。
   * リサイズされたノードは主軸間隔・クロス軸スロット・PositionedNode.width に反映される。
   */
  width?: number;
  /**
   * このノード個別の描画高さ。未指定なら opt.nodeHeight を使う。
   * リサイズされたノードは主軸間隔・クロス軸スロット・PositionedNode.height に反映される。
   */
  height?: number;
}

export interface LayoutInputEdge {
  id: string;
  source: string;
  target: string;
}

export interface LayoutRole {
  id: string;
  name: string;
  color?: string;
  /** ロールが希望する最小レーン厚（horizontal: 高さ / vertical: 幅）。過密時は自動拡張。 */
  laneHeight?: number;
}

export interface LayoutOptions {
  /** 描画の向き。horizontal=時間が左→右 / vertical=時間が上→下。 */
  orientation: FlowOrientation;
  /** 時間軸 1 ステップ分の最低の長さ（横の図の列幅）。縦の図は verticalLabelGap で決まる。 */
  columnWidth: number;
  /** ノードの描画幅（個別 width を持たないノードのデフォルト） */
  nodeWidth: number;
  /** ノードの描画高さ（個別 height を持たないノードのデフォルト） */
  nodeHeight: number;
  /** 同一セル内でクロス軸方向に積む際のノード間ギャップ */
  verticalGap: number;
  /**
   * 隣接タイムライン列の「ノード端どうしの間」に最低限確保する主軸方向の余白。
   * エッジ中間に表示される「運ぶ情報」チップが隣接ノードに隠れないよう、概ね
   * チップ 1 個分が収まる余白をここで確保する。隣接列の主軸中心間ピッチは
   * max(columnWidth, 前ノード半分 + 後ノード半分 + edgeLabelGap) になる（横の図）。
   */
  edgeLabelGap: number;
  /** 縦の図で、上下に並ぶノードの端どうしの間に空ける長さ。 */
  verticalLabelGap: number;
  /** 時間軸先頭マージン（最初のステップ中心までのオフセット） */
  marginX: number;
  /** レーン内のクロス軸方向パディング */
  lanePadding: number;
  /** レーンのデフォルト厚（ロールが laneHeight を持たない場合） */
  defaultLaneHeight: number;
  /**
   * ロール別レーン厚の手動オーバーライド（{ [roleId]: thickness }）。
   * レンダラ（computeLaneBands）の laneHeightOverrides と「同一の意味・同一の値」で
   * 渡すこと。指定があるレーンは「内容に追従した自動厚」と「override」の大きい方を
   * 採用する（max(autoThickness, override)）。これにより 整形 が算出するレーン厚と
   * 背景レーン帯のレンダリングが一致し、整形後にノードがレーン帯の外へはみ出さない。
   */
  laneHeightOverrides: Record<string, number>;
  /** roleId が roles に無い／null のノードを集約する未割当レーンのID */
  unassignedLaneId: string;
  /** 未割当レーンの表示名 */
  unassignedLaneName: string;
}

/**
 * 保存されている工程の位置から、図が横向き・縦向きのどちらで並べられたかを判定する。
 *
 * 向きは各自のブラウザにしか残らないが、位置は全員で共有している。位置に合わない向きで
 * 描くと、工程がレーンから外れて図が崩れる。横向きならレーンの順番と Y の順番が、
 * 縦向きなら X の順番がそろうので、どちらにそろっているかを見る。
 * はっきりしないとき（レーンが 1 つ、位置がばらばら等）は null。
 */
export function orientationFromPositions(
  nodes: ReadonlyArray<{ roleId?: string | null; x: number; y: number }>,
  laneIds: readonly string[],
): 'horizontal' | 'vertical' | null {
  const lane = new Map(laneIds.map((id, i) => [id, i] as const));
  const placed = nodes.filter((n) => n.roleId && lane.has(n.roleId));
  const score = (axis: 'x' | 'y'): number | null => {
    let inOrder = 0;
    let total = 0;
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const lanes = lane.get(placed[i].roleId!)! - lane.get(placed[j].roleId!)!;
        const pos = placed[i][axis] - placed[j][axis];
        if (lanes === 0 || pos === 0) continue;
        total++;
        if (lanes > 0 === pos > 0) inOrder++;
      }
    }
    return total === 0 ? null : inOrder / total;
  };
  const h = score('y');
  const v = score('x');
  if (h === null || v === null) return null;
  if (h >= 0.95 && v < 0.95) return 'horizontal';
  if (v >= 0.95 && h < 0.95) return 'vertical';
  return null;
}

/**
 * 分岐のひし形の最小の描画サイズ。工程と同じ 156×52 では文字が入らないため、一回り大きく描く。
 * 工程の枠（保存する位置・大きさ）は変えず中心を合わせて広げるので、既存の図の位置も矢印もずれない。
 */
export const DECISION_MIN_W = 184;
export const DECISION_MIN_H = 76;

/** 図に描く大きさ。ひし形だけ、枠（保存する大きさ）より大きくなることがある。 */
export function drawnNodeSize(n: { type?: string; width: number; height: number }): { width: number; height: number } {
  if (n.type !== 'DECISION') return { width: n.width, height: n.height };
  return { width: Math.max(n.width, DECISION_MIN_W), height: Math.max(n.height, DECISION_MIN_H) };
}

export const DEFAULT_LAYOUT_OPTIONS: LayoutOptions = {
  orientation: 'horizontal',
  columnWidth: 210,
  nodeWidth: 156,
  nodeHeight: 52,
  verticalGap: 18,
  edgeLabelGap: 120,
  verticalLabelGap: 88,
  marginX: 70,
  lanePadding: 22,
  defaultLaneHeight: 120,
  laneHeightOverrides: {},
  unassignedLaneId: '__unassigned__',
  unassignedLaneName: '未割当',
};

export interface PositionedNode {
  id: string;
  /** ノード中心X */
  x: number;
  /** ノード中心Y */
  y: number;
  width: number;
  height: number;
  roleId: string;
  laneIndex: number;
  type: LayoutNodeType;
  /** 入力 order のエコー（タイムライン軸の値） */
  order: number;
}

export interface Lane {
  roleId: string;
  name: string;
  color?: string;
  index: number;
  // --- horizontal レーン（横帯）ジオメトリ ---
  /** 横帯の上端Y（horizontal） */
  top: number;
  /** 横帯の高さ（horizontal） */
  height: number;
  /** 横帯の中心Y（horizontal） */
  centerY: number;
  // --- vertical レーン（縦列）ジオメトリ ---
  /** 縦列の左端X（vertical） */
  left: number;
  /** 縦列の幅（vertical） */
  width: number;
  /** 縦列の中心X（vertical） */
  centerX: number;
}

/** ノードの 4 辺いずれかを指す接続ハンドル側。 */
export type HandleSide = 'top' | 'right' | 'bottom' | 'left';

export interface FlowLayout {
  nodes: PositionedNode[];
  lanes: Lane[];
  width: number;
  height: number;
  orientation: FlowOrientation;
}

// ===========================================
// エッジDAGの最長経路（補助ユーティリティ）
// ===========================================

/**
 * エッジDAG上の「最長経路」を算出する補助関数。
 *
 * 注意: タイムライン軸はもはやこれでは決まらない（order 駆動になった）。
 * 自己ループ・端点欠落・重複の除去を含む堅牢なグラフ深さ計算として、
 * 補助/外部用途のために残している。循環があっても例外を投げない。
 */
export function computeLayers(
  nodeIds: string[],
  edges: LayoutInputEdge[],
): Map<string, number> {
  const idSet = new Set(nodeIds);
  const adjacency = new Map<string, string[]>();
  const indegree = new Map<string, number>();
  for (const id of nodeIds) {
    adjacency.set(id, []);
    indegree.set(id, 0);
  }

  // 自己ループ・端点欠落・重複を除いた有効エッジ
  const seen = new Set<string>();
  const validEdges: LayoutInputEdge[] = [];
  for (const e of edges) {
    if (!idSet.has(e.source) || !idSet.has(e.target)) continue;
    if (e.source === e.target) continue;
    const key = `${e.source}->${e.target}`;
    if (seen.has(key)) continue;
    seen.add(key);
    validEdges.push(e);
    adjacency.get(e.source)!.push(e.target);
    indegree.set(e.target, (indegree.get(e.target) ?? 0) + 1);
  }

  const layer = new Map<string, number>();
  for (const id of nodeIds) layer.set(id, 0);

  // Kahn のトポロジカル順で最長経路を緩和
  const remaining = new Map(indegree);
  const queue: string[] = nodeIds.filter((id) => (remaining.get(id) ?? 0) === 0);
  let processed = 0;
  while (queue.length > 0) {
    const u = queue.shift()!;
    processed++;
    const lu = layer.get(u)!;
    for (const v of adjacency.get(u)!) {
      if (layer.get(v)! < lu + 1) layer.set(v, lu + 1);
      const d = (remaining.get(v) ?? 0) - 1;
      remaining.set(v, d);
      if (d === 0) queue.push(v);
    }
  }

  // 循環で未処理のノード: 処理済み前任の最大layer+1、無ければ0
  if (processed < nodeIds.length) {
    const processedSet = new Set<string>();
    for (const id of nodeIds) {
      if ((remaining.get(id) ?? 0) === 0) processedSet.add(id);
    }
    const predsOf = new Map<string, string[]>();
    for (const e of validEdges) {
      if (!predsOf.has(e.target)) predsOf.set(e.target, []);
      predsOf.get(e.target)!.push(e.source);
    }
    for (const id of nodeIds) {
      if (processedSet.has(id)) continue;
      let best = 0;
      for (const p of predsOf.get(id) ?? []) {
        if (processedSet.has(p)) best = Math.max(best, layer.get(p)! + 1);
      }
      layer.set(id, best);
    }
  }

  return layer;
}

// ===========================================
// メイン: スイムレーン座標の算出
// ===========================================

function normalizeType(t?: string): LayoutNodeType {
  switch (t) {
    case 'START':
    case 'END':
    case 'PROCESS':
    case 'DECISION':
    case 'SYSTEM_INTEGRATION':
    case 'MANUAL_OPERATION':
    case 'DATA_STORE':
      return t;
    default:
      return 'PROCESS';
  }
}

/**
 * 各ノード id → タイムライン列インデックス（0始まり整数）への写像を作る。
 *
 * 時間軸は「矢印の前後関係（エッジの依存）」で駆動される: source→target は
 * 「時間が進む（source は target より前の列）」を意味する。列インデックスは
 * エッジ DAG 上の **最長経路（longest-path layering）** で決まる。これにより
 * 線形チェーン A→B→C は 0,1,2 と厳密に増える列を得る。
 *
 * 循環の扱い: DFS でバックエッジ（現在 DFS スタック上にあるノードへ戻るエッジ）を
 * 除外して残りを DAG にする。除外したバックエッジは列計算に使わないので、
 * n1→n2→n1 のような小さな循環も n1=0, n2=1 と時間軸方向に展開され、左端 1 列に
 * 潰れない（screenshot のバグ）。エッジに一切繋がっていないノード（孤立ノード・
 * 自己ループのみ）は layer 0（先頭列）に置かれ、同列のものはクロス軸に積み上がる
 * （従来どおりの「同 order 非連結ノードは同列で積む」挙動）。
 *
 * 起点: 循環があると「どこから辿り始めたか」で戻り矢印と前向き矢印が入れ替わる。
 * そのため START → 入ってくる矢印の無いノード → それ以外 の順に辿り始める。
 * （order が全て 0 の取り込み / MCP 製フローで、途中の工程が起点になり図が逆流するのを防ぐ）
 *
 * 決定性: 同じ優先度の中では (order, inputIndex) 昇順で安定化する。order が無い
 * ノードは 0 として扱う。循環があっても例外を投げない。
 */
function buildTimelineIndex(
  inputNodes: LayoutInputNode[],
  edges: LayoutInputEdge[],
): Map<string, number> {
  const idIndex = new Map<string, number>();
  inputNodes.forEach((n, i) => idIndex.set(n.id, i));
  const idSet = new Set(inputNodes.map((n) => n.id));
  const orderOf = (n: LayoutInputNode) =>
    typeof n.order === 'number' && Number.isFinite(n.order) ? n.order : 0;
  const orderById = new Map<string, number>();
  for (const n of inputNodes) orderById.set(n.id, orderOf(n));

  // (order, inputIndex) 昇順の決定的タイブレーク比較。
  const cmp = (a: string, b: string) => {
    const oa = orderById.get(a) ?? 0;
    const ob = orderById.get(b) ?? 0;
    if (oa !== ob) return oa - ob;
    return (idIndex.get(a) ?? 0) - (idIndex.get(b) ?? 0);
  };

  // --- 隣接リスト source→target（自己ループ・端点欠落・重複を除去） ---
  const adjacency = new Map<string, string[]>();
  for (const n of inputNodes) adjacency.set(n.id, []);
  const seenEdge = new Set<string>();
  for (const e of edges) {
    if (e.source === e.target) continue;
    if (!idSet.has(e.source) || !idSet.has(e.target)) continue;
    const k = `${e.source}->${e.target}`;
    if (seenEdge.has(k)) continue;
    seenEdge.add(k);
    adjacency.get(e.source)!.push(e.target);
  }
  // 隣接リストは (order, inputIndex) 昇順で安定化する。
  for (const list of Array.from(adjacency.values())) list.sort(cmp);

  // --- DFS で循環を切る: スタック上のノードへ戻るエッジ（バックエッジ）を除外し、
  //     残りを DAG とみなす。探索順は (order, inputIndex) 昇順で決定的。 ---
  const order = [...inputNodes.map((n) => n.id)].sort(cmp);
  const dagAdj = new Map<string, string[]>();
  for (const id of order) dagAdj.set(id, []);
  const state = new Map<string, 0 | 1 | 2>(); // 0=未訪問 1=スタック上 2=完了
  for (const id of order) state.set(id, 0);

  // 起点の優先順（START → 入辺なし → その他）。Array#sort は安定なので同順位は order のまま。
  const hasIncoming = new Set(Array.from(adjacency.values()).flat());
  const typeById = new Map(inputNodes.map((n) => [n.id, n.type] as const));
  const rootRank = (id: string) =>
    typeById.get(id) === 'START' ? 0 : hasIncoming.has(id) ? 2 : 1;
  const roots = [...order].sort((a, b) => rootRank(a) - rootRank(b));

  // 再帰だと深いグラフでスタック溢れし得るため明示スタックの反復 DFS。
  for (const root of roots) {
    if (state.get(root) !== 0) continue;
    const stack: Array<{ id: string; childIdx: number }> = [
      { id: root, childIdx: 0 },
    ];
    state.set(root, 1);
    while (stack.length > 0) {
      const frame = stack[stack.length - 1];
      const children = adjacency.get(frame.id)!;
      if (frame.childIdx >= children.length) {
        state.set(frame.id, 2);
        stack.pop();
        continue;
      }
      const next = children[frame.childIdx++];
      const st = state.get(next);
      if (st === 1) {
        // バックエッジ（循環）: DAG から除外する。
        continue;
      }
      // 前向き/交差エッジは DAG エッジとして採用する。
      dagAdj.get(frame.id)!.push(next);
      if (st === 0) {
        state.set(next, 1);
        stack.push({ id: next, childIdx: 0 });
      }
    }
  }

  // --- DAG 上の最長経路で layer を割り当てる ---
  // layer[v] = DAG 入辺が無ければ 0、あれば max(layer[u]+1)。孤立ノードは 0。
  const dagIndegree = new Map<string, number>();
  for (const id of order) dagIndegree.set(id, 0);
  for (const id of order) {
    for (const v of dagAdj.get(id)!) {
      dagIndegree.set(v, (dagIndegree.get(v) ?? 0) + 1);
    }
  }
  const layer = new Map<string, number>();
  for (const id of order) layer.set(id, 0);

  // Kahn のトポロジカル順（DAG なので必ず全ノードを処理できる）。
  // キューは (order, inputIndex) 昇順を保つよう挿入後にソートはせず、根集合を
  // 事前ソート済み order から拾うことで決定性を担保する。
  const remaining = new Map(dagIndegree);
  const queue: string[] = order.filter((id) => (remaining.get(id) ?? 0) === 0);
  let qi = 0;
  while (qi < queue.length) {
    const u = queue[qi++];
    const lu = layer.get(u)!;
    for (const v of dagAdj.get(u)!) {
      if (layer.get(v)! < lu + 1) layer.set(v, lu + 1);
      const d = (remaining.get(v) ?? 0) - 1;
      remaining.set(v, d);
      if (d === 0) queue.push(v);
    }
  }

  return layer;
}

/**
 * 構造（ロール × order）からスイムレーン図の全座標を算出する。
 *
 * - レーン = ロール（roles の並び順）。roleId 不明/未指定のノードは末尾の
 *   「未割当」レーンへ集約する。
 * - タイムライン軸 = 矢印の前後関係（エッジ DAG の最長経路）で決まる列/行インデックス。
 *   source→target は時間が進む向き。order + inputIndex は同一 (layer, lane) セル内の
 *   クロス軸積み上げ順のタイブレークに使う。
 * - 同一 (timeline, ロール) セルに複数ノードがある場合はクロス軸方向に
 *   並べ、必要に応じてそのレーンの厚みを自動拡張する。
 * - lanes / nodes / width / height は全て同一の laneOffsets から導出され、
 *   描画側（背景・ヘッダー・ノード）が常に一致する。
 * - 矢印がどの辺から出入りするかはここでは決めない（resolveAutoHandles が表示位置から求める）。
 *
 * horizontal: 時間=x（左→右）, レーン=横帯（上→下に積層, centerY）。
 * vertical:   時間=y（上→下）, レーン=縦列（左→右に並置, centerX）。
 */
export function computeFlowLayout(
  inputNodes: LayoutInputNode[],
  inputEdges: LayoutInputEdge[],
  inputRoles: LayoutRole[],
  options: Partial<LayoutOptions> = {},
): FlowLayout {
  const opt: LayoutOptions = { ...DEFAULT_LAYOUT_OPTIONS, ...options };
  const orientation: FlowOrientation = opt.orientation;
  const isHorizontal = orientation === 'horizontal';

  // --- レーン（ロール）の順序を確定 ---
  const roleOrder: LayoutRole[] = [...inputRoles];
  const knownRoleIds = new Set(roleOrder.map((r) => r.id));

  // 未割当ノードがあれば末尾に未割当レーンを足す
  const hasUnassigned = inputNodes.some(
    (n) => !n.roleId || !knownRoleIds.has(n.roleId),
  );
  if (hasUnassigned) {
    roleOrder.push({
      id: opt.unassignedLaneId,
      name: opt.unassignedLaneName,
      color: '#94a3b8',
      laneHeight: opt.defaultLaneHeight,
    });
    knownRoleIds.add(opt.unassignedLaneId);
  }

  const laneIndexOf = new Map<string, number>();
  roleOrder.forEach((r, i) => laneIndexOf.set(r.id, i));

  const resolveRoleId = (roleId?: string | null): string =>
    roleId && knownRoleIds.has(roleId) ? roleId : opt.unassignedLaneId;

  // --- タイムライン軸（order 昇順 + エッジによる同 order 連鎖の展開）を算出 ---
  const timelineIndexOf = buildTimelineIndex(inputNodes, inputEdges);

  // 各ノードの実効サイズ（個別 width/height 優先、無ければ opt のデフォルト）。
  const nodeWidthOf = (n: LayoutInputNode): number =>
    typeof n.width === 'number' && n.width > 0 ? n.width : opt.nodeWidth;
  const nodeHeightOf = (n: LayoutInputNode): number =>
    typeof n.height === 'number' && n.height > 0 ? n.height : opt.nodeHeight;
  // クロス軸 / 主軸方向のノード実効サイズ（向きで入れ替わる）。
  // 分岐のひし形は枠より大きく描くので、積み上げの場所取りだけ描画サイズで見る
  // （PositionedNode の width/height は枠のまま。中心→左上の変換がずれないようにするため）。
  const crossSizeOf = (n: LayoutInputNode): number => {
    const size = drawnNodeSize({ type: n.type, width: nodeWidthOf(n), height: nodeHeightOf(n) });
    return isHorizontal ? size.height : size.width;
  };
  const mainSizeOf = (n: LayoutInputNode): number =>
    isHorizontal ? nodeWidthOf(n) : nodeHeightOf(n);

  // --- (timeline, レーン) セルへグルーピング ---
  type Cell = LayoutInputNode & {
    timeline: number;
    laneIndex: number;
    orderValue: number;
  };
  const cells = new Map<string, Cell[]>();
  const cellKey = (timeline: number, laneIndex: number) =>
    `${timeline}:${laneIndex}`;

  let maxTimeline = 0;
  inputNodes.forEach((n) => {
    const rid = resolveRoleId(n.roleId);
    const laneIndex = laneIndexOf.get(rid)!;
    const orderValue = n.order ?? 0;
    const timeline = timelineIndexOf.get(n.id) ?? 0;
    maxTimeline = Math.max(maxTimeline, timeline);
    const key = cellKey(timeline, laneIndex);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key)!.push({ ...n, timeline, laneIndex, orderValue });
  });

  // 各セルを order 昇順（同値は元順）で安定ソート
  const cellLists: Cell[][] = Array.from(cells.values());
  for (const list of cellLists) {
    const indexed = list.map((c: Cell, i: number) => ({ c, i }));
    indexed.sort((a, b) => {
      const oa = a.c.orderValue;
      const ob = b.c.orderValue;
      return oa !== ob ? oa - ob : a.i - b.i;
    });
    indexed.forEach((entry, i) => {
      list[i] = entry.c;
    });
  }

  // --- 各レーンの実効厚（過密セルに合わせ自動拡張） ---
  // セル内クロス軸スタックの実長（ノード実サイズ + ギャップ）を求めるヘルパ。
  const cellStackCrossLength = (list: Cell[]): number => {
    if (list.length === 0) return 0;
    let sum = 0;
    for (const c of list) sum += crossSizeOf(c);
    return sum + (list.length - 1) * opt.verticalGap;
  };
  const effectiveSizes: number[] = roleOrder.map((_r, laneIndex) => {
    // レーン内の最も厚いセル（個別サイズを考慮した実クロス軸スタック長）に合わせる。
    let maxStack = 0;
    for (let t = 0; t <= maxTimeline; t++) {
      const list = cells.get(cellKey(t, laneIndex));
      if (list) maxStack = Math.max(maxStack, cellStackCrossLength(list));
    }
    const required = maxStack > 0 ? maxStack + opt.lanePadding * 2 : 0;
    const desired = _r.laneHeight ?? opt.defaultLaneHeight;
    const autoThickness = Math.max(desired, required, opt.defaultLaneHeight);
    // 手動オーバーライドがあれば、自動厚と override の大きい方を採用する。
    // computeLaneBands と同一の max() 規約なので、整形が算出するレーン厚が
    // 背景レーン帯（レンダラ）と一致し、整形後のノードが帯からはみ出さない。
    const override = opt.laneHeightOverrides[_r.id];
    if (typeof override === 'number' && override > 0) {
      return Math.max(autoThickness, override);
    }
    return autoThickness;
  });

  // --- レーンオフセット（単一の座標源） ---
  const lanes: Lane[] = [];
  let crossStart = 0;
  roleOrder.forEach((r, i) => {
    const size = effectiveSizes[i];
    const center = crossStart + size / 2;
    lanes.push(
      isHorizontal
        ? {
            roleId: r.id,
            name: r.name,
            color: r.color,
            index: i,
            top: crossStart,
            height: size,
            centerY: center,
            // vertical 用フィールドは埋めるが非アクティブ
            left: 0,
            width: 0,
            centerX: 0,
          }
        : {
            roleId: r.id,
            name: r.name,
            color: r.color,
            index: i,
            // horizontal 用フィールドは埋めるが非アクティブ
            top: 0,
            height: 0,
            centerY: 0,
            left: crossStart,
            width: size,
            centerX: center,
          },
    );
    crossStart += size;
  });
  const crossTotal = crossStart;

  // --- 時間軸方向の列ごとの主軸中心（個別サイズ + 情報チップ余白を考慮） ---
  // 各タイムライン列の「主軸方向の最大ノードサイズ」を集計する。隣接列の中心間
  // ピッチは max(columnWidth, 前列半分 + 後列半分 + edgeLabelGap) とし、エッジ中間の
  // 情報チップ（可変幅）が概ね 1 個収まる余白を確保する。全ノード既定サイズかつ
  // columnWidth が十分なら従来どおり等ピッチ（= columnWidth）になる。
  const columnMainSize: number[] = [];
  for (let t = 0; t <= maxTimeline; t++) {
    let maxMain = 0;
    for (let laneIndex = 0; laneIndex < roleOrder.length; laneIndex++) {
      const list = cells.get(cellKey(t, laneIndex));
      if (!list) continue;
      for (const c of list) maxMain = Math.max(maxMain, mainSizeOf(c));
    }
    // ノードの無い列でもデフォルトサイズ分の幅を確保（ピッチ計算の半分に使う）。
    columnMainSize[t] = maxMain > 0 ? maxMain : (isHorizontal ? opt.nodeWidth : opt.nodeHeight);
  }
  // 列中心を累積。先頭列は「左端（縦なら上端）＝ marginX」になるよう中心を
  // marginX + 先頭列の実サイズ/2 に置く（中心を marginX にすると半分が
  // レーンラベル帯側へはみ出し、先頭ノードがラベルと重なるため）。
  const columnCenter: number[] = [];
  let mainCursor =
    opt.marginX +
    (columnMainSize[0] ?? (isHorizontal ? opt.nodeWidth : opt.nodeHeight)) / 2;
  for (let t = 0; t <= maxTimeline; t++) {
    if (t === 0) {
      columnCenter[0] = mainCursor;
      continue;
    }
    const halves = columnMainSize[t - 1] / 2 + columnMainSize[t] / 2;
    // 縦の図では札が線の途中に横向きで載るので、間隔は札の高さ分でよい。
    const pitch = isHorizontal
      ? Math.max(opt.columnWidth, halves + opt.edgeLabelGap)
      : halves + opt.verticalLabelGap;
    mainCursor += pitch;
    columnCenter[t] = mainCursor;
  }

  // 時間軸方向の中心座標（timeline 列/行 → ピクセル）
  const timeCenter = (timeline: number) =>
    columnCenter[timeline] ?? opt.marginX + timeline * opt.columnWidth;

  // --- ノード座標の確定 ---
  const positioned: PositionedNode[] = [];
  for (const [key, list] of Array.from(cells.entries())) {
    const [timelineStr, laneStr] = key.split(':');
    const timeline = Number(timelineStr);
    const laneIndex = Number(laneStr);
    const lane = lanes[laneIndex];

    const along = timeCenter(timeline); // 時間軸方向の中心
    const laneCenter = isHorizontal ? lane.centerY : lane.centerX;

    // セル内の積み上げ全体の長さ（個別クロス軸サイズ + ギャップ）を求め、
    // レーン中心に対してクロス軸センタリング。各ノードの中心は
    // 「前ノードまでの累積長 + 自ノード半分」で決まる（サイズ差で重ならない）。
    const stackSize = cellStackCrossLength(list);
    const stackStart = laneCenter - stackSize / 2; // スタック上端（クロス軸先頭）
    let crossCursor = stackStart;

    list.forEach((c, i) => {
      if (i > 0) crossCursor += opt.verticalGap;
      const half = crossSizeOf(c) / 2;
      const cross = crossCursor + half; // このノードのクロス軸中心
      crossCursor += crossSizeOf(c);
      positioned.push({
        id: c.id,
        x: isHorizontal ? along : cross,
        y: isHorizontal ? cross : along,
        width: nodeWidthOf(c),
        height: nodeHeightOf(c),
        roleId: roleOrder[laneIndex].id,
        laneIndex,
        type: normalizeType(c.type),
        order: c.orderValue,
      });
    });
  }

  // 安定した出力順（入力ノード順）
  const orderIndex = new Map(inputNodes.map((n, i) => [n.id, i] as const));
  positioned.sort((a, b) => orderIndex.get(a.id)! - orderIndex.get(b.id)!);

  // 時間軸方向の全長: 最終列中心 + その列の主軸半分 + 末尾マージン。
  // （個別サイズ・チップ余白で広がった可変ピッチを正しく反映する）
  const lastCenter = columnCenter[maxTimeline] ?? opt.marginX;
  const lastHalfMain = (columnMainSize[maxTimeline] ?? (isHorizontal ? opt.nodeWidth : opt.nodeHeight)) / 2;
  const timeExtent = lastCenter + lastHalfMain + opt.marginX;

  return {
    nodes: positioned,
    lanes,
    width: isHorizontal ? timeExtent : crossTotal,
    height: isHorizontal ? crossTotal : timeExtent,
    orientation,
  };
}

// ===========================================
// 自由配置レーン帯の算出（computeLaneBands）
// ===========================================
//
// computeFlowLayout が「構造（order）→ 決定的な座標」を吐くのに対し、
// computeLaneBands は「自由に置かれた（保存済み）ノード座標 → そのノード群を
// 包む背景レーン帯」を吐く純粋関数。
//
// レーン = ロール（roles の並び順）。roleId 不明/未指定のノードは末尾の
// 「未割当」レーンへ集約する（computeFlowLayout と同じ規約）。
//
// horizontal: 各レーンは「全幅の横帯」。帯の高さ = そのロールのノード群の
//   縦方向（Y）の広がり + パディング（minLaneHeight 未満なら minLaneHeight）。
//   帯は上→下に積層する（前レーンの下端から次レーンが始まる）。
// vertical:   軸を入れ替える。各レーンは「全高の縦列」。列の幅 = そのロールの
//   ノード群の横方向（X）の広がり + パディング。列は左→右に並置する。
//
// React / @xyflow に一切依存しない（単体テスト可能）。

/** computeLaneBands に渡す、自由配置された 1 ノードの幾何（中心座標 + サイズ）。 */
export interface BandInputNode {
  id: string;
  /** 所属ロール。未指定/不明なら「未割当」レーンへ。 */
  roleId?: string | null;
  /** 分岐のひし形は枠より大きく描くので、その大きさで帯に収める。 */
  type?: string;
  /** ノード中心X。 */
  x: number;
  /** ノード中心Y。 */
  y: number;
  width: number;
  height: number;
}

export interface LaneBandsOptions {
  /** レーン帯の最小厚（horizontal: 高さ / vertical: 幅）。 */
  minLaneHeight: number;
  /** ノード群の外周に足すクロス軸パディング（両側）。 */
  lanePadding: number;
  /** 時間軸方向の余白（horizontal: 右側の幅余白 / vertical: 下側の高さ余白）。 */
  contentMargin: number;
  /** roleId が roles に無い／null のノードを集約する未割当レーンのID。 */
  unassignedLaneId: string;
  /** 未割当レーンの表示名。 */
  unassignedLaneName: string;
  /**
   * ロール別レーン厚の手動オーバーライド（{ [roleId]: thickness }）。
   * 指定があるレーンは「自動算出した内容に追従する厚み」と「このオーバーライド値」の
   * 大きい方を採用する（max(autoContentHeight, override)）。これにより手動で広げた
   * レーンが内容に応じて勝手に縮まず、内容がオーバーライド値を超えたら自動拡張される。
   * 指定が無いレーンは従来どおり完全自動サイズ。
   */
  laneHeightOverrides: Record<string, number>;
}

export const DEFAULT_LANE_BANDS_OPTIONS: LaneBandsOptions = {
  // 整形（DEFAULT_LAYOUT_OPTIONS）と同じ値。違うと、空の帯の分だけ工程と帯がずれていく。
  minLaneHeight: DEFAULT_LAYOUT_OPTIONS.defaultLaneHeight,
  lanePadding: DEFAULT_LAYOUT_OPTIONS.lanePadding,
  contentMargin: 120,
  unassignedLaneId: '__unassigned__',
  unassignedLaneName: '未割当',
  laneHeightOverrides: {},
};

/** computeLaneBands の戻り値（背景レーン帯 + 全体キャンバスサイズ）。 */
export interface LaneBandsResult {
  lanes: Lane[];
  /** 全ノードを包むキャンバス幅。 */
  width: number;
  /** 全ノードを包むキャンバス高さ。 */
  height: number;
  orientation: FlowOrientation;
  /**
   * 時間軸方向の帯の始点（horizontal: 左端X / vertical: 上端Y）。
   * 原点より手前（負座標）にノードが無ければ 0。あればそのノードを覆う負値。
   * 帯は [mainStart, mainStart + width(horizontal)/height(vertical)] に伸びる。
   */
  mainStart: number;
}

/**
 * 自由配置されたノード座標から、ロールごとの背景レーン帯を算出する純粋関数。
 *
 * - レーンの並びは roles の順。未割当ノードがあれば末尾に未割当レーンを足す。
 * - horizontal: レーン帯は全幅・高さ自動（その行のノードの縦広がりに追従）、上→下に積層。
 * - vertical:   レーン列は全高・幅自動（その列のノードの横広がりに追従）、左→右に並置。
 * - ノードを持たないレーンは minLaneHeight ぶんの厚みで描く。
 */
export function computeLaneBands(
  inputNodes: BandInputNode[],
  inputRoles: LayoutRole[],
  orientation: FlowOrientation,
  options: Partial<LaneBandsOptions> = {},
): LaneBandsResult {
  const opt: LaneBandsOptions = { ...DEFAULT_LANE_BANDS_OPTIONS, ...options };
  const isHorizontal = orientation === 'horizontal';

  // --- レーン（ロール）の順序を確定（computeFlowLayout と同じ規約） ---
  const roleOrder: LayoutRole[] = [...inputRoles];
  const knownRoleIds = new Set(roleOrder.map((r) => r.id));
  const hasUnassigned = inputNodes.some(
    (n) => !n.roleId || !knownRoleIds.has(n.roleId),
  );
  if (hasUnassigned) {
    roleOrder.push({
      id: opt.unassignedLaneId,
      name: opt.unassignedLaneName,
      color: '#94a3b8',
    });
    knownRoleIds.add(opt.unassignedLaneId);
  }

  const resolveRoleId = (roleId?: string | null): string =>
    roleId && knownRoleIds.has(roleId) ? roleId : opt.unassignedLaneId;

  // --- ロール → 所属ノードへグルーピング ---
  const byRole = new Map<string, BandInputNode[]>();
  for (const r of roleOrder) byRole.set(r.id, []);
  for (const n of inputNodes) {
    byRole.get(resolveRoleId(n.roleId))!.push(n);
  }

  // --- コンテンツ全体の時間軸方向の広がり（全レーン共通の帯の長さに使う） ---
  // horizontal: 帯は全幅 → 全ノードの右端の最大値で決める。
  // vertical:   列は全高 → 全ノードの下端の最大値で決める。
  let contentExtent = 0; // 時間軸方向の最大到達点
  // 時間軸方向の始点。原点より手前（負座標）へドラッグされたノードがあれば、その手前端
  // + パディングまで帯を伸ばす（無ければ 0 のまま＝従来どおり）。
  let mainStart = 0;
  for (const n of inputNodes) {
    const center = isHorizontal ? n.x : n.y;
    const half = (isHorizontal ? n.width : n.height) / 2;
    contentExtent = Math.max(contentExtent, center + half);
    // ノード手前端が実際に負のときだけ伸ばす（原点付近のノードで帯全体がずれないように）。
    if (center - half < 0) mainStart = Math.min(mainStart, center - half - opt.lanePadding);
  }
  // 時間軸方向の全長（ノードが無くても最低限の帯長を確保）。mainStart からの長さ。
  const bandLength =
    Math.max(contentExtent + opt.contentMargin, opt.minLaneHeight * 3) - mainStart;

  // --- 各レーンを contiguous（前レーンの下端から連続）に積み、所属ノードを内包 ---
  //
  // 不変条件: 各ノードのクロス軸中心（と半サイズ）は必ず自レーン帯の内側に収まる。
  //
  // レーンはロール順に「前レーンの下端 = 現在のカーソル」から連続配置する
  // （contiguous & ordered, 重ならない）。これは computeFlowLayout のレーン積層
  // 規約と一致する。各レーンの厚みは「所属ノードのクロス座標スパン + 両側パディング」
  // を minLaneHeight まで底上げし、さらに override があれば override まで拡張する
  // （max を採用 = 手動で広げたレーンが内容で勝手に縮まない / 内容超過時のみ自動拡張）。
  //
  // 重要: 帯は laneStart(=cursor) から thickness ぶん下へ伸ばすだけでなく、
  // 「所属ノードが thickness 内に収まらない」場合は laneEnd を naturalEnd まで
  // 必ず延長する。これにより override で前レーンが押し下がっても、後続レーンの
  // ノードが帯の外（上/下）へはみ出すことが構造的に起きない（band ⊇ content を保証）。
  const crossHalf = (n: BandInputNode) => {
    const size = drawnNodeSize(n);
    return (isHorizontal ? size.height : size.width) / 2;
  };
  const lanes: Lane[] = [];
  // 先頭レーンは通常 0 から始まるが、先頭レーンのノードが原点より手前（負のクロス座標）に
  // 置かれている場合は、そのノード上端 - パディングまで始点を引き上げる（帯の外へ出さない）。
  // 2 本目以降は前レーン下端から連続させる規約のため、上方向へは伸ばせない（前レーンと重なる）。
  let crossOrigin = 0;
  if (roleOrder.length > 0) {
    for (const n of byRole.get(roleOrder[0].id)!) {
      const half = crossHalf(n);
      const center = isHorizontal ? n.y : n.x;
      if (center - half < 0) crossOrigin = Math.min(crossOrigin, center - half - opt.lanePadding);
    }
  }
  let cursor = crossOrigin;
  roleOrder.forEach((r, i) => {
    const members = byRole.get(r.id)!;
    const override = opt.laneHeightOverrides[r.id];
    const hasOverride = typeof override === 'number' && override > 0;
    const minThickness = Math.max(opt.minLaneHeight, r.laneHeight ?? 0);

    // レーンは前レーンの下端から連続して始まる（ordered, non-overlapping）。
    const laneStart = cursor;
    let laneEnd: number;

    if (members.length > 0) {
      let maxCross = -Infinity;
      for (const n of members) {
        const half = crossHalf(n);
        const center = isHorizontal ? n.y : n.x;
        maxCross = Math.max(maxCross, center + half);
      }
      const naturalEnd = maxCross + opt.lanePadding;
      // 内容スパン（laneStart からノード下端 + パディングまで）と最小厚の大きい方。
      laneEnd = Math.max(laneStart + minThickness, naturalEnd);
      // 手動オーバーライドがあれば自動厚と override の大きい方まで拡張。
      if (hasOverride) {
        const autoThickness = laneEnd - laneStart;
        laneEnd = laneStart + Math.max(autoThickness, override);
      }
      // band ⊇ content の保証: 何があってもノード下端 + パディングまでは必ず覆う。
      // （override 等で厚みが決まった後も、内容がそれを超えるなら帯を延長する）
      laneEnd = Math.max(laneEnd, naturalEnd);
    } else {
      laneEnd = laneStart + (hasOverride ? Math.max(minThickness, override) : minThickness);
    }

    const thickness = laneEnd - laneStart;
    const center = laneStart + thickness / 2;
    lanes.push(
      isHorizontal
        ? {
            roleId: r.id,
            name: r.name,
            color: r.color,
            index: i,
            top: laneStart,
            height: thickness,
            centerY: center,
            left: 0,
            width: 0,
            centerX: 0,
          }
        : {
            roleId: r.id,
            name: r.name,
            color: r.color,
            index: i,
            top: 0,
            height: 0,
            centerY: 0,
            left: laneStart,
            width: thickness,
            centerX: center,
          },
    );
    cursor = laneEnd;
  });
  const crossTotal = cursor - crossOrigin;

  return {
    lanes,
    width: isHorizontal ? bandLength : crossTotal,
    height: isHorizontal ? crossTotal : bandLength,
    orientation,
    mainStart,
  };
}

// ===========================================
// 矢印の接続辺（自動）
// ===========================================

/** 左上座標とサイズで表したノードの矩形。 */
export interface NodeRect {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface EdgeHandles {
  sourceHandle: HandleSide;
  targetHandle: HandleSide;
  /** 向かい合う辺を結ぶとき、途中で折れる場所（未指定なら真ん中）。 */
  center?: { x?: number; y?: number };
}

const HANDLE_SIDE_VALUES: readonly string[] = ['top', 'right', 'bottom', 'left'];

/** 保存値が有効な辺ならその値、未指定・不正な値なら null（= 自動）。 */
export function asHandleSide(value: string | null | undefined): HandleSide | null {
  return value && HANDLE_SIDE_VALUES.includes(value) ? (value as HandleSide) : null;
}

/**
 * 接続辺が未指定（自動）の矢印について、出る辺・入る辺を現在の位置関係から求める。
 *
 * 辺を保存せず毎回求めるので、MCP や取り込みで作った矢印も、ノードを動かした後の矢印も、
 * 常に相手のいる側から出て向かい合う辺へ入る。
 *
 * - 横（縦）にだけ離れていれば左右（上下）の辺。両方に離れていれば差の大きい軸。
 * - 斜めの矢印は、途中の工程の裏を通らず、つながりの無い別の矢印と同じ線の上を通らない
 *   辺の組み合わせを選ぶ（重なると、どこから出た矢印か読めなくなる）。
 * - まっすぐ結ぶと別の工程を突き抜ける、または行き来する 2 本が重なるときは回り込ませる
 *   （横並び: 進む矢印は上・戻る矢印は下 / 縦並び: 進む矢印は左・戻る矢印は右）。
 */
export function resolveAutoHandles(
  nodes: NodeRect[],
  edges: LayoutInputEdge[],
): Map<string, EdgeHandles> {
  const rectById = new Map(nodes.map((n) => [n.id, n] as const));
  const pairs = new Set(edges.map((e) => `${e.source}>${e.target}`));
  const out = new Map<string, EdgeHandles>();
  /** 通り道が決まった矢印。 */
  const drawn: Array<{ edge: LayoutInputEdge; path: Point[] }> = [];
  const diagonals: Array<{ edge: LayoutInputEdge; a: NodeRect; b: NodeRect; candidates: EdgeHandles[] }> = [];
  const settle = (edge: LayoutInputEdge, a: NodeRect, b: NodeRect, sides: EdgeHandles) => {
    out.set(edge.id, sides);
    drawn.push({ edge, path: elbowPath(a, b, sides) });
  };

  for (const e of edges) {
    const a = rectById.get(e.source);
    const b = rectById.get(e.target);
    if (!a || !b || a === b) continue;
    const dx = b.x + b.width / 2 - (a.x + a.width / 2);
    const dy = b.y + b.height / 2 - (a.y + a.height / 2);
    const apartX = Math.abs(dx) >= (a.width + b.width) / 2;
    const apartY = Math.abs(dy) >= (a.height + b.height) / 2;
    const horizontal = apartX === apartY ? Math.abs(dx) >= Math.abs(dy) : apartX;
    const forward = horizontal ? dx > 0 : dy > 0;
    const hasReturn = pairs.has(`${e.target}>${e.source}`);

    if (apartX && apartY) {
      // 斜め: 戻りの矢印は軸を替えて、行きの矢印と同じ経路をなぞらないようにする。
      const useHorizontal = hasReturn && !forward ? !horizontal : horizontal;
      const byX = facingSides(true, dx > 0);
      const byY = facingSides(false, dy > 0);
      const [first, last] = useHorizontal ? [byX, byY] : [byY, byX];
      diagonals.push({
        edge: e,
        a,
        b,
        candidates: [
          first,
          { sourceHandle: last.sourceHandle, targetHandle: first.targetHandle },
          { sourceHandle: first.sourceHandle, targetHandle: last.targetHandle },
          last,
        ],
      });
      continue;
    }

    const crossesNode = nodes.some(
      (n) => n !== a && n !== b && isBetween(n, a, b, horizontal),
    );
    if (crossesNode || (hasReturn && !forward)) {
      const side: HandleSide = horizontal
        ? forward
          ? 'top'
          : 'bottom'
        : forward
          ? 'left'
          : 'right';
      settle(e, a, b, { sourceHandle: side, targetHandle: side });
      continue;
    }
    settle(e, a, b, facingSides(horizontal, forward));
  }

  // まっすぐな矢印の道が決まってから、斜めの矢印の道を選ぶ（先の候補ほど自然な出方）。
  for (const { edge, a, b, candidates } of diagonals) {
    let best = candidates[0];
    let bestCost = Infinity;
    for (const c of candidates.flatMap((sides) => bendOptions(a, b, sides))) {
      const path = elbowPath(a, b, c);
      const behind = nodes.filter((n) => n !== a && n !== b && pathCrosses(path, n)).length;
      let shared = 0;
      for (const d of drawn) {
        // 分岐・合流でまとまるのは自然なので数えない
        if (d.edge.source === edge.source || d.edge.target === edge.target) continue;
        shared += sharedLength(path, d.path);
      }
      const cost = behind * 1e6 + (shared > 8 ? shared : 0);
      if (cost < bestCost) {
        bestCost = cost;
        best = c;
      }
    }
    settle(edge, a, b, best);
  }
  return out;
}

function facingSides(horizontal: boolean, forward: boolean): EdgeHandles {
  if (horizontal) {
    return forward
      ? { sourceHandle: 'right', targetHandle: 'left' }
      : { sourceHandle: 'left', targetHandle: 'right' };
  }
  return forward
    ? { sourceHandle: 'bottom', targetHandle: 'top' }
    : { sourceHandle: 'top', targetHandle: 'bottom' };
}

type Point = { x: number; y: number };

/** 向かい合う辺を結ぶ Z 字の矢印は、折れる場所を真ん中からずらした形も候補にする。 */
function bendOptions(a: NodeRect, b: NodeRect, sides: EdgeHandles): EdgeHandles[] {
  const path = elbowPath(a, b, sides);
  if (path.length !== 4) return [sides];
  const horizontal = path[1].x === path[2].x;
  const [from, to] = horizontal ? [path[0].x, path[3].x] : [path[0].y, path[3].y];
  // 辺から 20px は必ずまっすぐ出る（xyflow と同じ）。その間に余裕が無ければ真ん中だけ。
  const room = Math.abs(to - from) - 40;
  if (room < 40) return [sides];
  const start = from + Math.sign(to - from) * 20;
  const at = (t: number) => Math.round(start + (to - Math.sign(to - from) * 20 - start) * t);
  return [
    sides,
    ...[0.3, 0.7, 0.1, 0.9].map((t) => ({ ...sides, center: horizontal ? { x: at(t) } : { y: at(t) } })),
  ];
}

/** 2 ノードを結ぶ折れ線（xyflow の直角の矢印と同じ曲がり方）。 */
function elbowPath(a: NodeRect, b: NodeRect, sides: EdgeHandles): Point[] {
  const anchor = (r: NodeRect, side: HandleSide): Point => ({
    x: side === 'left' ? r.x : side === 'right' ? r.x + r.width : r.x + r.width / 2,
    y: side === 'top' ? r.y : side === 'bottom' ? r.y + r.height : r.y + r.height / 2,
  });
  const from = anchor(a, sides.sourceHandle);
  const to = anchor(b, sides.targetHandle);
  if (sides.sourceHandle === sides.targetHandle) {
    // 同じ辺どうし = 外へ 20px 出てから回り込む
    const out = { left: [-20, 0], right: [20, 0], top: [0, -20], bottom: [0, 20] }[sides.sourceHandle];
    if (out[0]) {
      const x = out[0] < 0 ? Math.min(from.x, to.x) + out[0] : Math.max(from.x, to.x) + out[0];
      return [from, { x, y: from.y }, { x, y: to.y }, to];
    }
    const y = out[1] < 0 ? Math.min(from.y, to.y) + out[1] : Math.max(from.y, to.y) + out[1];
    return [from, { x: from.x, y }, { x: to.x, y }, to];
  }
  const isX = (side: HandleSide) => side === 'left' || side === 'right';
  const [outX, inX] = [isX(sides.sourceHandle), isX(sides.targetHandle)];
  if (outX !== inX) return [from, outX ? { x: to.x, y: from.y } : { x: from.x, y: to.y }, to];
  const mid = { x: sides.center?.x ?? (from.x + to.x) / 2, y: sides.center?.y ?? (from.y + to.y) / 2 };
  return outX
    ? [from, { x: mid.x, y: from.y }, { x: mid.x, y: to.y }, to]
    : [from, { x: from.x, y: mid.y }, { x: to.x, y: mid.y }, to];
}

/** 2 本の折れ線（縦横の線だけ）が、同じ線の上に重なっている長さ。 */
function sharedLength(p: Point[], q: Point[]): number {
  const segments = (path: Point[]) => path.slice(1).map((b, i) => [path[i], b] as const);
  const overlap = (a: number, b: number, c: number, d: number) =>
    Math.max(0, Math.min(Math.max(a, b), Math.max(c, d)) - Math.max(Math.min(a, b), Math.min(c, d)));
  let total = 0;
  for (const [a, b] of segments(p)) {
    for (const [c, d] of segments(q)) {
      const near = (v: number, w: number) => Math.abs(v - w) < 4;
      if (near(a.x, b.x) && near(c.x, d.x) && near(a.x, c.x)) total += overlap(a.y, b.y, c.y, d.y);
      else if (near(a.y, b.y) && near(c.y, d.y) && near(a.y, c.y)) total += overlap(a.x, b.x, c.x, d.x);
    }
  }
  return total;
}

/** 縦横の線だけでできた折れ線が、矩形の内側を通るか。 */
function pathCrosses(path: Point[], r: NodeRect): boolean {
  return path.slice(1).some((p, i) => {
    const q = path[i];
    return (
      Math.max(p.x, q.x) > r.x &&
      Math.min(p.x, q.x) < r.x + r.width &&
      Math.max(p.y, q.y) > r.y &&
      Math.min(p.y, q.y) < r.y + r.height
    );
  });
}

/** a と b の中心を結ぶ線（ほぼ軸に平行）が n の矩形を横切るか。 */
function isBetween(n: NodeRect, a: NodeRect, b: NodeRect, horizontal: boolean): boolean {
  const main = (r: NodeRect) => (horizontal ? r.x + r.width / 2 : r.y + r.height / 2);
  const cross = (r: NodeRect) => (horizontal ? r.y + r.height / 2 : r.x + r.width / 2);
  const t = (main(n) - main(a)) / (main(b) - main(a));
  if (!(t > 0 && t < 1)) return false;
  const lineCross = cross(a) + (cross(b) - cross(a)) * t;
  return Math.abs(cross(n) - lineCross) < (horizontal ? n.height : n.width) / 2;
}

// ===========================================
// 表示位置（配置済み + 未配置）
// ===========================================

export interface PlacementNode {
  id: string;
  roleId?: string | null;
  width: number;
  height: number;
  /** 保存済みの左上座標。未配置なら null。 */
  position: { x: number; y: number } | null;
}

/**
 * 各ノードの表示位置（左上座標）を決める。自分のロールの帯にある配置済みノードは動かさない。
 * 案件にロールが増えた・順番が変わったなどで帯だけが動き、別のロールの帯に入って見える
 * ノードは、担当を読み違えないよう自分の帯まで動かす（保存値は変えない）。
 *
 * 未配置のノードは整形レイアウト上の位置に置く。ただし、手で並べ替えたフローに後から
 * 工程が足された場合、整形レイアウトの位置は実際の並びと合わず、別レーンや他の工程の上に
 * 乗ってしまう。そのときは前後の工程の隣・自分のレーン・空いている場所に置く。
 */
export function resolveNodePositions(
  nodes: PlacementNode[],
  edges: LayoutInputEdge[],
  roles: LayoutRole[],
  layout: FlowLayout,
  bandOptions: Partial<LaneBandsOptions> = {},
): Map<string, { x: number; y: number }> {
  return keepNodesInOwnLane(
    nodes,
    placeNodes(nodes, edges, roles, layout, bandOptions),
    roles,
    layout.orientation,
    bandOptions,
  );
}

/** 中心が自分の帯より手前にあるノードを、位置関係を保ったまま自分の帯の中へ移す。 */
function keepNodesInOwnLane(
  nodes: PlacementNode[],
  positions: Map<string, { x: number; y: number }>,
  roles: LayoutRole[],
  orientation: FlowOrientation,
  bandOptions: Partial<LaneBandsOptions>,
): Map<string, { x: number; y: number }> {
  const isHorizontal = orientation === 'horizontal';
  const result = new Map(positions);
  const knownRoles = new Set(roles.map((r) => r.id));
  const crossStart = (n: PlacementNode) => {
    const p = result.get(n.id)!;
    return isHorizontal ? p.y : p.x;
  };
  const crossSize = (n: PlacementNode) => (isHorizontal ? n.height : n.width);
  // 前の帯を広げると後ろの帯も動くため、手前の帯から順に確定させる
  for (let index = 0; index <= roles.length; index += 1) {
    const { lanes } = computeLaneBands(
      nodes.map((n) => {
        const p = result.get(n.id)!;
        return { ...n, x: p.x + n.width / 2, y: p.y + n.height / 2 };
      }),
      roles,
      orientation,
      bandOptions,
    );
    const lane = lanes[index];
    if (!lane) break;
    const start = isHorizontal ? lane.top : lane.left;
    const strays = nodes.filter(
      (n) =>
        (n.roleId && knownRoles.has(n.roleId)
          ? n.roleId === lane.roleId
          : !knownRoles.has(lane.roleId)) && crossStart(n) + crossSize(n) / 2 < start,
    );
    if (strays.length === 0) continue;
    const shift =
      start + DEFAULT_LANE_BANDS_OPTIONS.lanePadding - Math.min(...strays.map(crossStart));
    for (const n of strays) {
      const p = result.get(n.id)!;
      result.set(n.id, isHorizontal ? { x: p.x, y: p.y + shift } : { x: p.x + shift, y: p.y });
    }
  }
  return result;
}

function placeNodes(
  nodes: PlacementNode[],
  edges: LayoutInputEdge[],
  roles: LayoutRole[],
  layout: FlowLayout,
  bandOptions: Partial<LaneBandsOptions>,
): Map<string, { x: number; y: number }> {
  const isHorizontal = layout.orientation === 'horizontal';
  const seedById = new Map(
    layout.nodes.map((n) => [n.id, { x: n.x - n.width / 2, y: n.y - n.height / 2 }] as const),
  );
  const seeded = new Map(
    nodes.map((n) => [n.id, n.position ?? seedById.get(n.id) ?? { x: 0, y: 0 }] as const),
  );
  const pending = nodes.filter((n) => !n.position);
  const placed = nodes.filter((n) => n.position);
  if (pending.length === 0 || placed.length === 0) return seeded;

  const rectOf = (n: PlacementNode, p: { x: number; y: number }): NodeRect => ({
    id: n.id,
    x: p.x,
    y: p.y,
    width: n.width,
    height: n.height,
  });
  const bandsOf = (list: PlacementNode[], positions: Map<string, { x: number; y: number }>) =>
    computeLaneBands(
      list.map((n) => {
        const p = positions.get(n.id)!;
        return { ...n, x: p.x + n.width / 2, y: p.y + n.height / 2 };
      }),
      roles,
      layout.orientation,
      bandOptions,
    );
  const mainStart = (r: NodeRect) => (isHorizontal ? r.x : r.y);
  const mainSize = (r: { width: number; height: number }) => (isHorizontal ? r.width : r.height);
  const crossCenter = (r: NodeRect) => (isHorizontal ? r.y + r.height / 2 : r.x + r.width / 2);
  const overlaps = (a: NodeRect, b: NodeRect) =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

  // --- 整形レイアウトの位置のままで破綻しないなら、それを使う ---
  const seedMain = (id: string) => {
    const p = seedById.get(id);
    return p ? (isHorizontal ? p.x : p.y) : 0;
  };
  const bands = bandsOf(nodes, seeded);
  const knownRoles = new Set(roles.map((r) => r.id));
  const laneIdOf = (n: PlacementNode) =>
    n.roleId && knownRoles.has(n.roleId) ? n.roleId : null;
  const seedsFit =
    nodes.every((n) => {
      const lane = bands.lanes.find((l) =>
        laneIdOf(n) ? l.roleId === n.roleId : !knownRoles.has(l.roleId),
      );
      if (!lane) return false;
      const c = crossCenter(rectOf(n, seeded.get(n.id)!));
      const start = isHorizontal ? lane.top : lane.left;
      return c >= start && c <= start + (isHorizontal ? lane.height : lane.width);
    }) &&
    pending.every((n) => {
      const r = rectOf(n, seeded.get(n.id)!);
      return placed.every((m) => !overlaps(r, rectOf(m, m.position!)));
    }) &&
    edges.every((e) => {
      const s = seeded.get(e.source);
      const t = seeded.get(e.target);
      if (!s || !t || seedMain(e.source) >= seedMain(e.target)) return true;
      return isHorizontal ? s.x < t.x : s.y < t.y;
    });
  if (seedsFit) return seeded;

  // --- 前後の工程を手がかりに置き直す（前工程が先に置かれるよう時間順に処理） ---
  const result = new Map(placed.map((n) => [n.id, n.position!] as const));
  const nodeById = new Map(nodes.map((n) => [n.id, n] as const));
  const baseBands = bandsOf(placed, result);
  const GAP = DEFAULT_LAYOUT_OPTIONS.edgeLabelGap;
  const order = [...pending].sort((a, b) => seedMain(a.id) - seedMain(b.id));

  for (const n of order) {
    const rects = Array.from(result, ([id, p]) => rectOf(nodeById.get(id)!, p));
    const placedRects = (ids: string[]) => rects.filter((r) => ids.includes(r.id));
    const before = placedRects(edges.filter((e) => e.target === n.id).map((e) => e.source));
    const after = placedRects(edges.filter((e) => e.source === n.id).map((e) => e.target));

    let main = seedMain(n.id);
    if (before.length > 0) {
      main = Math.max(...before.map((r) => mainStart(r) + mainSize(r))) + GAP;
    } else if (after.length > 0) {
      main = Math.min(...after.map(mainStart)) - GAP - mainSize(n);
    }

    // 同じレーンの工程のうち一番近いものと高さをそろえる。居なければレーンの中央。
    const laneMates = rects.filter((r) => laneIdOf(nodeById.get(r.id)!) === laneIdOf(n));
    const nearest = laneMates.sort(
      (a, b) => Math.abs(mainStart(a) - main) - Math.abs(mainStart(b) - main),
    )[0];
    const lane = baseBands.lanes.find((l) => l.roleId === laneIdOf(n));
    const last = baseBands.lanes[baseBands.lanes.length - 1];
    const cross = nearest
      ? crossCenter(nearest)
      : lane
        ? isHorizontal
          ? lane.centerY
          : lane.centerX
        : (last ? (isHorizontal ? last.top + last.height : last.left + last.width) : 0) +
          DEFAULT_LANE_BANDS_OPTIONS.minLaneHeight / 2;

    const at = (m: number) =>
      isHorizontal ? { x: m, y: cross - n.height / 2 } : { x: cross - n.width / 2, y: m };
    for (;;) {
      const hit = rects.find((r) => overlaps(rectOf(n, at(main)), r));
      if (!hit) break;
      main = mainStart(hit) + mainSize(hit) + GAP / 2;
    }
    result.set(n.id, at(main));
  }
  return result;
}
