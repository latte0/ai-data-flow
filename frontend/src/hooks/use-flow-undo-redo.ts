'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FlowData, NodeRestoreRefs } from '@/components/flow-editor/flow-types';
import { nextUndoSeq } from './undo-seq';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5021';

// ローカルに積むスタックの上限（spec: 直近 N=50）。
const MAX_STACK = 50;
// 連続操作（ドラッグ等）を 1 スナップショットに集約する debounce。
const CAPTURE_DEBOUNCE_MS = 400;

// ===========================================
// スナップショット型（restore の body と同形 = 正規化した flowData）
// ===========================================

export type SnapshotNodeLink = {
  informationTypeId: string;
  direction: 'INPUT' | 'OUTPUT';
  order?: number;
};

export type SnapshotNode = {
  id: string;
  type?: string;
  label: string;
  positionX?: number;
  positionY?: number;
  /** 手動リサイズ後の描画サイズ（null=既定サイズ）。旧スナップは未保持（undefined）。 */
  width?: number | null;
  height?: number | null;
  order?: number;
  roleId?: string | null;
  processingTime?: string | null;
  handledCount?: string | null;
  supplement?: string | null;
  metadata?: Record<string, unknown>;
  childFlowId?: string | null;
  informationLinks?: SnapshotNodeLink[];
  screens?: Array<{ slug: string; label?: string | null }>;
  // 以下は未保持（undefined）なら、復元しても今の値を残す（旧スナップなど）。
  description?: string | null;
  /** 他の業務フローとの連携。 */
  links?: Array<{
    direction: 'INPUT' | 'OUTPUT';
    targetFlowId: string;
    targetNodeId?: string | null;
    label?: string | null;
    order?: number;
  }>;
  /** 削除で外れる紐づけ（添付など）。ノードを作り直すときだけ使われ、等価判定には含めない。 */
  restoreRefs?: NodeRestoreRefs;
};

export type SnapshotEdge = {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  label?: string;
  condition?: string;
  informationTypeId?: string | null;
  pathStyle?: string | null;
  labelT?: number | null;
  infoT?: number | null;
  /** 矢印に紐づく API。未保持（undefined）なら今の値を残す。 */
  apiLinks?: Array<{ apiEndpointId: string }>;
};

export type FlowSnapshotData = {
  nodes: SnapshotNode[];
  edges: SnapshotEdge[];
  /** レーン(ロール)別の手動幅。スイムレーン幅の Undo/Redo 用（未保持の旧スナップは undefined）。 */
  laneHeights?: Record<string, number>;
  /** flowData 以外の付随状態（例: 画像要素配列）。型は呼び出し側(restoreExtra)が解釈する。 */
  extra?: unknown;
};

type PersistedStack = {
  stack: FlowSnapshotData[];
  index: number;
};

// DB スナップショット履歴（GET /snapshots）の1件。
type DbSnapshot = {
  id: string;
  seq: number;
  label: string | null;
  data: unknown;
  createdAt: string;
};

// ===========================================
// 正規化: 現在の flowData → restore body と同形のスナップショット
// ===========================================
export function serializeSnapshot(flowData: FlowData): FlowSnapshotData {
  const nodes: SnapshotNode[] = (flowData.nodes ?? []).map((n) => ({
    id: n.id,
    type: n.type,
    label: n.label,
    positionX: n.positionX,
    positionY: n.positionY,
    // リサイズも履歴に含める。以前は width/height を持たなかったため、リサイズは「変化なし」と
    // 判定されて捕捉されず、直後の ⌘Z がリサイズではなく 1 つ前の別操作を取り消していた。
    // null（既定サイズ）も明示して送る＝リサイズ前の「未設定」へも戻せる。
    width: n.width ?? null,
    height: n.height ?? null,
    order: n.order,
    roleId: n.roleId ?? n.role?.id ?? null,
    processingTime: n.processingTime ?? null,
    handledCount: n.handledCount ?? null,
    supplement: n.supplement ?? null,
    metadata: n.metadata,
    childFlowId: n.childFlowId ?? null,
    informationLinks: (n.informationLinks ?? []).map((l) => ({
      informationTypeId: l.informationTypeId,
      direction: l.direction,
      order: l.order,
    })),
    screens: (n.screens ?? []).map((s) => ({ slug: s.slug, label: s.label })),
    description: n.description,
    links: n.links?.map((l) => ({
      direction: l.direction,
      targetFlowId: l.targetFlowId,
      targetNodeId: l.targetNodeId,
      label: l.label,
      order: l.order,
    })),
    restoreRefs: n.restoreRefs,
  }));

  const edges: SnapshotEdge[] = (flowData.edges ?? []).map((e) => ({
    id: e.id,
    sourceNodeId: e.sourceNodeId,
    targetNodeId: e.targetNodeId,
    sourceHandle: e.sourceHandle ?? null,
    targetHandle: e.targetHandle ?? null,
    label: e.label,
    condition: e.condition,
    informationTypeId: e.informationTypeId ?? null,
    pathStyle: e.pathStyle ?? null,
    labelT: e.labelT ?? null,
    infoT: e.infoT ?? null,
    apiLinks: e.apiLinks?.map((l) => ({ apiEndpointId: l.apiEndpointId })),
  }));

  // スイムレーン幅（laneHeights）も履歴に含める（幅調整も Cmd+Z で戻せるように）。
  return { nodes, edges, laneHeights: flowData.laneHeights ?? {} };
}

// オブジェクトキーを再帰的にソートして文字列化する（キー順非依存の安定比較）。
// laneHeights / node.metadata は Postgres jsonb 由来でキー順が保存時に正規化され、
// 楽観値（挿入順）と再取得値（jsonb順）で JSON.stringify がズレる。素の stringify 比較だと
// 同値なのに「変化あり」と誤判定し、復元直後に余計な capture が走って redo が消える。
function stableStringify(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
  if (Array.isArray(v)) return '[' + v.map(stableStringify).join(',') + ']';
  const obj = v as Record<string, unknown>;
  // 値が null / undefined のキーは「無い」のと同値として扱う（キーごと落とす）。
  // 項目を後から足したスナップ（例: width/height）と、それを持たない旧スナップ・DB 往復で
  // undefined キーが消えたスナップが、同じ状態なのに不一致と判定されるのを防ぐ。
  // 空配列も同様（例: screens を持たない旧スナップと、画面の紐づけが 0 件の現在状態）。
  const isEmpty = (x: unknown) =>
    x === null || x === undefined || (Array.isArray(x) && x.length === 0);
  const keys = Object.keys(obj)
    .filter((k) => !isEmpty(obj[k]))
    .sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + stableStringify(obj[k])).join(',') + '}';
}

// 2 スナップショットが等価か（捕捉ループ・無変化 push の抑止用）。キー順非依存で比較する。
// 添付などの紐づけ（restoreRefs）の違いは変化とみなさない（図の編集ではなく、Undo でも戻さないため）。
export function snapshotsEqual(a: FlowSnapshotData, b: FlowSnapshotData): boolean {
  const comparable = (s: FlowSnapshotData) => ({
    ...s,
    nodes: s.nodes.map((n) => ({ ...n, restoreRefs: undefined })),
  });
  return stableStringify(comparable(a)) === stableStringify(comparable(b));
}

/**
 * 現在状態 snap と等価なエントリの位置を返す（無ければ -1）。
 * preferIndex のエントリが等価ならそれを優先し、そうでなければ末尾側（新しい方）から探す。
 * 履歴を読み直した直後に「今の実状態は履歴のどこか」を突き合わせるのに使う。
 */
export function findSnapshotIndex(
  stack: FlowSnapshotData[],
  snap: FlowSnapshotData,
  preferIndex?: number,
): number {
  if (
    preferIndex !== undefined &&
    stack[preferIndex] &&
    snapshotsEqual(stack[preferIndex], snap)
  ) {
    return preferIndex;
  }
  for (let i = stack.length - 1; i >= 0; i--) {
    if (snapshotsEqual(stack[i], snap)) return i;
  }
  return -1;
}

export interface UseFlowUndoRedoOptions {
  /** 現在のフロー ID（切替で履歴を読み直す）。 */
  flowId: string | null;
  /** 現在のフロー状態（捕捉対象）。 */
  flowData: FlowData | null;
  /** 認可ヘッダ（page 側の getHeaders を共用）。 */
  getHeaders: () => Record<string, string>;
  /**
   * restore 後にフル状態を再取得する（page 側の fetchFlowData）。
   * isRestoring=true の間は捕捉 useEffect が push しないようにフラグを立てる。
   */
  refetch: (id: string) => Promise<void> | void;
  /**
   * flowData 以外で履歴に含めたい付随状態（例: 画像要素配列）。
   * これが変わると（移動/リサイズ/追加/削除）新スナップを capture する。
   */
  extraState?: unknown;
  /**
   * undo/redo 時に snap.extra をサーバ＋クライアントへ適用する
   * （例: 画像要素を id 保持で一括復元し、キャンバスを再読込）。
   * サーバ正規化後の extra を返すと、フックが現在の snapshot.extra をそれで上書きして
   * 再同期後の capture と等価にし、redo 消失を防ぐ（返さない＝上書きしない）。
   */
  restoreExtra?: (extra: unknown) => Promise<unknown> | unknown;
  /**
   * extra（画像要素など）が初期ロード済みかどうか。false の間は baseline 確立を待つ。
   * extra は flowData より後に非同期ロードされるため、これを待たないと baseline が
   * extra 抜きで確立され、初回ロード自体が「全削除」スナップとして履歴に乗ってしまう。
   * 未指定（undefined）は従来どおり即 baseline 化する（extra を使わない呼び出し用）。
   */
  extraReady?: boolean;
  /** undo/redo の復元（PUT /restore）が失敗したときに呼ばれる（ユーザーへの通知用）。 */
  onRestoreError?: () => void;
}

export interface UseFlowUndoRedoResult {
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  /** restore 由来の再取得中フラグ（capture を抑止する間 true）。 */
  isRestoring: boolean;
  /** 次の undo が取り消す捕捉の seq（端＝null）。画像 op-log と比較して ⌘Z の振り先を決める。 */
  peekUndoSeq: () => number | null;
  /** 次の redo が再適用する捕捉の seq（端＝null）。 */
  peekRedoSeq: () => number | null;
}

// ===========================================
// useFlowUndoRedo: スナップショット型 Undo/Redo フック
// - state stack: FlowSnapshotData[] + index
// - localStorage `flow-undo-<flowId>` に {stack,index} を保存/復元
// - 初回ロードで GET /snapshots（DB 履歴）→ スタック復元（無ければ現在状態を baseline=index0）
// - flowData の変化を監視し、確定操作後に新スナップを push（redo 分破棄）→ localStorage + POST /snapshots
//   連続操作は debounce(~400ms)で集約。Undo/Redo 由来の再取得（isRestoring 中）は push しない。
// - undo/redo: index を進退 → PUT /restore(stack[index]) → refetch(isRestoring)
// ===========================================
export function useFlowUndoRedo(
  options: UseFlowUndoRedoOptions,
): UseFlowUndoRedoResult {
  const { flowId, flowData, getHeaders, refetch, extraState, restoreExtra, extraReady, onRestoreError } =
    options;
  const onRestoreErrorRef = useRef(onRestoreError);
  onRestoreErrorRef.current = onRestoreError;
  // 付随状態(extra)と復元関数は最新参照を ref に保持（依存配列を増やさない）。
  const extraStateRef = useRef<unknown>(extraState);
  extraStateRef.current = extraState;
  const restoreExtraRef = useRef(restoreExtra);
  restoreExtraRef.current = restoreExtra;
  const extraReadyRef = useRef(extraReady);
  extraReadyRef.current = extraReady;

  const [stack, setStack] = useState<FlowSnapshotData[]>([]);
  const [index, setIndex] = useState(0);

  // restore→refetch の間 true。capture useEffect はこの間 push しない。
  const isRestoringRef = useRef(false);
  const [isRestoring, setIsRestoring] = useState(false);

  // DB 履歴のロード/初回 baseline 確立が済んだフロー ID（再 hydrate の二重実行防止）。
  const hydratedFlowIdRef = useRef<string | null>(null);
  // 現在 stack が属するフロー ID。フロー切替直後にこれと flowId がズレている間は
  // 捕捉/undo/redo を止め、別フローの flowData を取り違えて push しないようにする。
  const stackFlowIdRef = useRef<string | null>(null);
  // capture の debounce タイマ。
  const captureTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // stack/index の最新値を捕捉ロジックから参照するための ref（依存配列を増やさない）。
  const stackRef = useRef<FlowSnapshotData[]>(stack);
  const indexRef = useRef(index);
  stackRef.current = stack;
  indexRef.current = index;
  // stack と同順・同長で各エントリを「いつ捕捉したか」の単調 seq を保持する（画像 op-log と
  // 横断比較して ⌘Z の振り先を決める）。hydrate 由来（前セッションの履歴）は 0＝最古とし、
  // 今セッションの新規操作（seq≥1）が必ず上回るようにする。undo/redo は index だけ動かすので
  // この配列は不変。capture/baseline/reset/hydrate で stack と同じ加工を施し整合を保つ。
  const seqStackRef = useRef<number[]>([]);
  // 次の capture（debounce 満了時の push）に使う「予約 seq」。変化を検知した時点（=操作時刻に近い）で
  // 採番してここに置き、満了時にこれを使う。満了時に採番すると debounce 窓(400ms)の間に同期採番される
  // 画像 op より新しい seq になり、⌘Z が直近の画像操作でなくフローを取り消してしまう（誤チャンネル）。
  const pendingCaptureSeqRef = useRef<number | null>(null);
  // debounce 待ちの捕捉スナップ（undo/redo 直前に flush して 1 エントリとして確定させる）。
  const pendingSnapRef = useRef<FlowSnapshotData | null>(null);
  // 履歴（localStorage / DB）を読み直した直後に「現在の実状態は履歴のどこか」を 1 回だけ
  // 突き合わせるためのフラグと、その突き合わせを走らせるための再実行トリガ。
  const reconcileRef = useRef(false);
  const [hydrateTick, setHydrateTick] = useState(0);

  const storageKey = useMemo(
    () => (flowId ? `flow-undo-${flowId}` : null),
    [flowId],
  );

  // ---- localStorage 保存 ----
  const persist = useCallback(
    (nextStack: FlowSnapshotData[], nextIndex: number) => {
      if (!storageKey) return;
      try {
        const payload: PersistedStack = {
          stack: nextStack.slice(-MAX_STACK),
          index: Math.min(nextIndex, nextStack.length - 1),
        };
        localStorage.setItem(storageKey, JSON.stringify(payload));
      } catch {
        /* localStorage 不可は致命ではない（メモリ内スタックは生きる） */
      }
    },
    [storageKey],
  );

  // ---- DB へ履歴を1件追加（POST /snapshots） ----
  const postSnapshot = useCallback(
    async (snap: FlowSnapshotData, label?: string) => {
      if (!flowId) return;
      try {
        const res = await fetch(
          `${API_URL}/api/business-flows/${flowId}/snapshots`,
          {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ label: label ?? null, data: snap }),
          },
        );
        if (!res.ok) throw new Error('Failed to post snapshot');
      } catch (err) {
        console.error('Failed to post flow snapshot:', err);
      }
    },
    [flowId, getHeaders],
  );

  // ---- restore（PUT /restore）→ refetch（isRestoring 中は capture 抑止） ----
  const applyRestore = useCallback(
    async (snap: FlowSnapshotData, nextIndex: number) => {
      if (!flowId) return;
      isRestoringRef.current = true;
      setIsRestoring(true);
      try {
        const res = await fetch(
          `${API_URL}/api/business-flows/${flowId}/restore`,
          {
            method: 'PUT',
            headers: getHeaders(),
            body: JSON.stringify({ nodes: snap.nodes, edges: snap.edges }),
          },
        );
        if (!res.ok) throw new Error('Failed to restore flow');
        // 復元が成功してから履歴位置を動かす。以前は PUT の前に index を進めていたため、
        // 復元が失敗すると画面もサーバも変わらないまま 1 手ぶん黙って消費されていた。
        indexRef.current = nextIndex;
        setIndex(nextIndex);
        persist(stackRef.current, nextIndex);
        // スイムレーン幅(laneHeights)もスナップショットへ戻す。snapshot に含まれる場合のみ
        // 復元する（旧スナップは未保持＝undefined なので現状のレーン幅を維持し、誤ってクリアしない）。
        if (snap.laneHeights !== undefined) {
          const lh = await fetch(`${API_URL}/api/business-flows/${flowId}`, {
            method: 'PUT',
            headers: getHeaders(),
            body: JSON.stringify({ laneHeights: snap.laneHeights }),
          });
          if (!lh.ok) throw new Error('Failed to restore lane heights');
        }
        // 付随状態(extra=画像要素など)も復元する（snapshot に含まれる場合のみ）。
        // restoreExtra 内でサーバ復元＋キャンバス再読込を行い、サーバ正規化後の extra を返す。
        // 返り値で現在の snapshot.extra を上書きし、再同期後の capture が等価判定で一致して
        // redo が消えないようにする（例: 削除済み添付が null へ正規化されるケース）。
        if (restoreExtraRef.current && snap.extra !== undefined) {
          const canonical = await restoreExtraRef.current(snap.extra);
          if (canonical !== undefined) {
            const i = indexRef.current;
            const cur = stackRef.current;
            if (cur[i]) {
              const nextStack = cur.slice();
              nextStack[i] = { ...nextStack[i], extra: canonical };
              setStack(nextStack);
              stackRef.current = nextStack;
              persist(nextStack, i);
            }
          }
        }
        await refetch(flowId);
      } catch (err) {
        console.error('Failed to restore flow snapshot:', err);
        onRestoreErrorRef.current?.();
      } finally {
        // refetch による flowData 更新で走る capture useEffect を一度通してから解除する。
        // microtask ではなく次フレームで落とすことで、その変化を確実に無視させる。
        setTimeout(() => {
          isRestoringRef.current = false;
          setIsRestoring(false);
        }, 0);
      }
    },
    [flowId, getHeaders, refetch, persist],
  );

  // ===========================================
  // フロー切替時の同期リセット
  //  - stack を即時に空へ戻し、hydrate/baseline を新フロー用に再走させる。
  //  - 進行中の debounce 捕捉も破棄（旧フローの flowData を新スタックへ混ぜない）。
  // ===========================================
  useEffect(() => {
    stackFlowIdRef.current = flowId;
    hydratedFlowIdRef.current = null;
    if (captureTimerRef.current) {
      clearTimeout(captureTimerRef.current);
      captureTimerRef.current = null;
    }
    setStack([]);
    setIndex(0);
    stackRef.current = [];
    indexRef.current = 0;
    seqStackRef.current = [];
    pendingCaptureSeqRef.current = null;
    pendingSnapRef.current = null;
    reconcileRef.current = false;
  }, [flowId]);

  // ===========================================
  // フロー切替 / 初回ロード: DB 履歴 → スタック復元
  //  - localStorage に保存済みスタックがあればまずそれを採用（オフライン高速）
  //  - DB に履歴があれば DB を優先（リロード/別端末でも残る）。現在位置=末尾。
  //  - どちらも無ければ baseline は最初の flowData 捕捉時に確立する（index=0）。
  // ===========================================
  useEffect(() => {
    if (!flowId) return;
    if (hydratedFlowIdRef.current === flowId) return;

    let cancelled = false;

    const hydrate = async () => {
      // 1) localStorage から（あれば即時復元）
      let restored = false;
      try {
        const raw = storageKey ? localStorage.getItem(storageKey) : null;
        if (raw) {
          const parsed = JSON.parse(raw) as PersistedStack;
          if (
            parsed &&
            Array.isArray(parsed.stack) &&
            parsed.stack.length > 0
          ) {
            const s = parsed.stack.slice(-MAX_STACK);
            const i = Math.min(
              Math.max(parsed.index ?? s.length - 1, 0),
              s.length - 1,
            );
            if (!cancelled) {
              setStack(s);
              setIndex(i);
              seqStackRef.current = s.map(() => 0); // 復元分は最古扱い
              restored = true;
            }
          }
        }
      } catch {
        /* noop */
      }

      // 2) DB 履歴を読む（直近 N を seq 昇順）。あればこちらを優先採用。
      try {
        const res = await fetch(
          `${API_URL}/api/business-flows/${flowId}/snapshots?limit=${MAX_STACK}`,
          { headers: getHeaders() },
        );
        if (res.ok) {
          const rows = (await res.json()) as DbSnapshot[];
          if (!cancelled && Array.isArray(rows) && rows.length > 0) {
            const dbStack = rows
              .map((r) => r.data as FlowSnapshotData)
              .filter(
                (d): d is FlowSnapshotData =>
                  !!d && Array.isArray(d.nodes) && Array.isArray(d.edges),
              );
            if (dbStack.length > 0) {
              setStack(dbStack);
              setIndex(dbStack.length - 1);
              seqStackRef.current = dbStack.map(() => 0); // 復元分は最古扱い
              persist(dbStack, dbStack.length - 1);
              restored = true;
            }
          }
        }
      } catch {
        /* DB 履歴の取得失敗は致命ではない（localStorage / baseline にフォールバック） */
      }

      if (!cancelled) {
        // どちらも無ければ baseline は capture useEffect が最初の flowData で確立する。
        hydratedFlowIdRef.current = restored ? flowId : null;
        if (restored) {
          // 読み直した履歴の「現在位置」は末尾とは限らない（Undo した後にリロードした場合、
          // 実状態は履歴の途中にある。DB 履歴は位置を持たない）。次の捕捉 effect で実状態と
          // 突き合わせて位置を合わせる。flowData が先に届いていても走るよう再実行を促す。
          reconcileRef.current = true;
          setHydrateTick((t) => t + 1);
        }
      }
    };

    void hydrate();
    return () => {
      cancelled = true;
    };
    // storageKey は flowId に従属。getHeaders/persist は安定。
  }, [flowId, storageKey, getHeaders, persist]);

  // 捕捉スナップを現在位置の直後へ積む（redo 分は破棄）。stack/index の ref も同期更新するので、
  // 直後に undo() が ref を読んでも新しい位置が見える。
  const commitCapture = useCallback(
    (snap: FlowSnapshotData) => {
      const base = stackRef.current.slice(0, indexRef.current + 1);
      const last = base[base.length - 1];
      if (last && snapshotsEqual(last, snap)) {
        pendingCaptureSeqRef.current = null;
        return; // 二重抑止
      }

      const next = [...base, snap].slice(-MAX_STACK);
      const nextIndex = next.length - 1;
      // seqStack も stack と同じ加工（index+1 で truncate → 予約 seq 追記 → 同じ -MAX_STACK）。
      const capturedSeq = pendingCaptureSeqRef.current ?? nextUndoSeq();
      pendingCaptureSeqRef.current = null;
      const seqBase = seqStackRef.current.slice(0, indexRef.current + 1);
      seqStackRef.current = [...seqBase, capturedSeq].slice(-MAX_STACK);
      stackRef.current = next;
      indexRef.current = nextIndex;
      setStack(next);
      setIndex(nextIndex);
      persist(next, nextIndex);
      void postSnapshot(snap);
    },
    [persist, postSnapshot],
  );

  // ===========================================
  // 捕捉: flowData の変化を監視して新スナップを push
  //  - isRestoring 中（undo/redo 由来の refetch）はスキップ
  //  - 初回（スタック空）は baseline として 1 回だけ index=0 で確立（POST しない）
  //  - 変化が無ければ（同値）push しない
  //  - 連続操作は debounce(~400ms)で集約
  // ===========================================
  useEffect(() => {
    if (!flowId || !flowData) return;
    if (isRestoringRef.current) return; // restore 由来の再取得は捕捉しない
    // flowData が現在のフローのものか（切替直後のリセット完了後）を確認。
    if (stackFlowIdRef.current !== flowId) return;
    if (flowData.id !== flowId) return; // refetch 中で別フローの残骸が来ても無視

    // flowData 由来のスナップに付随状態(extra=画像要素など)を合成する。
    const snap: FlowSnapshotData = {
      ...serializeSnapshot(flowData),
      extra: extraStateRef.current,
    };

    // baseline 未確立（スタック空）→ 即時に index=0 で baseline 化（POST しない）。
    if (stackRef.current.length === 0) {
      // extra（画像など）が未ロードなら baseline を待つ（初回ロードを履歴に乗せない）。
      if (extraReadyRef.current === false) return;
      setStack([snap]);
      setIndex(0);
      seqStackRef.current = [0]; // baseline は操作ではない＝最古
      persist([snap], 0);
      hydratedFlowIdRef.current = flowId;
      return;
    }

    // 履歴を読み直した直後の 1 回だけ: 実状態と等価なエントリを探して現在位置を合わせる。
    // 以前は常に「末尾＝現在」とみなしていたため、Undo 後にリロードすると次の ⌘Z が
    // 取り消し済みの変更を再適用していた。等価なエントリが無ければ（別端末/API での変更など）
    // 末尾を現在位置として、下の通常捕捉で実状態を新エントリとして積む。
    if (reconcileRef.current) {
      if (extraReadyRef.current === false) return; // extra 未ロードでは比較できない
      reconcileRef.current = false;
      const found = findSnapshotIndex(stackRef.current, snap, indexRef.current);
      const target = found >= 0 ? found : stackRef.current.length - 1;
      if (target !== indexRef.current) {
        indexRef.current = target;
        setIndex(target);
        persist(stackRef.current, target);
      }
    }

    // 現在位置のスナップと同値なら何もしない（refetch ループ・冪等操作の抑止）。
    const current = stackRef.current[indexRef.current];
    if (current && snapshotsEqual(current, snap)) {
      pendingCaptureSeqRef.current = null; // 無変化なら予約 seq を持ち越さない（stale 防止）
      // 添付などの紐づけだけが変わったときは、1 手に数えず現在のエントリを差し替える
      // （次にノードを削除して取り消したとき、最新の紐づけで戻せるように）。
      if (stableStringify(current.nodes) !== stableStringify(snap.nodes)) {
        const nextStack = stackRef.current.slice();
        nextStack[indexRef.current] = snap;
        stackRef.current = nextStack;
        setStack(nextStack);
        persist(nextStack, indexRef.current);
      }
      return;
    }

    // 変化を検知した「今」（≒操作時刻）で seq を予約する。満了時に採番すると、debounce 窓内に
    // 同期採番される画像 op より新しくなって ⌘Z の振り先がズレる。窓内の連続変化では最新で上書き
    // （集約スナップの seq＝最後の変化の時刻）。
    pendingCaptureSeqRef.current = nextUndoSeq();

    // debounce で集約（連続ドラッグ等を 1 スナップに）。
    if (captureTimerRef.current) clearTimeout(captureTimerRef.current);
    pendingSnapRef.current = snap;
    captureTimerRef.current = setTimeout(() => {
      captureTimerRef.current = null;
      pendingSnapRef.current = null;
      if (isRestoringRef.current) {
        pendingCaptureSeqRef.current = null; // 復元由来でキャンセル：予約 seq を持ち越さない
        return;
      }
      commitCapture(snap);
    }, CAPTURE_DEBOUNCE_MS);

    return () => {
      // 依存が変わる（次の変化 / 同値の再取得）かアンマウントで、待機中の捕捉は破棄する。
      // 続く effect 本体が現在状態で「同値なら何もしない / 変化ありなら張り直す」を判断する。
      if (captureTimerRef.current) {
        clearTimeout(captureTimerRef.current);
        captureTimerRef.current = null;
      }
      pendingSnapRef.current = null;
    };
    // extraState（画像要素など）が変わったときも capture を走らせる。
  }, [flowId, flowData, extraState, persist, commitCapture, hydrateTick]);

  // debounce 待ちの捕捉があれば今すぐ確定させる。undo/redo の直前に呼ぶ。
  // 以前は編集から 400ms 以内に ⌘Z を押すと、待機中の捕捉が復元でキャンセルされたうえで
  // 「1 つ前のエントリ」へ戻っていたため、直前の編集とその前の編集の 2 手が一度に消え、
  // 直前の編集は Redo でも戻せなかった。先に確定させれば ⌘Z は直前の 1 手だけを取り消す。
  const flushPendingCapture = useCallback(() => {
    if (!captureTimerRef.current) return;
    clearTimeout(captureTimerRef.current);
    captureTimerRef.current = null;
    const snap = pendingSnapRef.current;
    pendingSnapRef.current = null;
    if (snap) commitCapture(snap);
  }, [commitCapture]);

  // ---- Undo / Redo ----
  // index は applyRestore が「復元成功後」に進める（失敗時は据え置き）。
  const undo = useCallback(() => {
    if (isRestoringRef.current) return;
    flushPendingCapture(); // 直前の編集を 1 エントリとして確定してから戻る
    if (indexRef.current <= 0) return; // 端は no-op
    const nextIndex = indexRef.current - 1;
    const snap = stackRef.current[nextIndex];
    if (!snap) return;
    void applyRestore(snap, nextIndex);
  }, [applyRestore, flushPendingCapture]);

  const redo = useCallback(() => {
    if (isRestoringRef.current) return;
    flushPendingCapture(); // 待機中の編集があれば確定（＝redo 分は破棄され no-op になる）
    if (indexRef.current >= stackRef.current.length - 1) return; // 端は no-op
    const nextIndex = indexRef.current + 1;
    const snap = stackRef.current[nextIndex];
    if (!snap) return;
    void applyRestore(snap, nextIndex);
  }, [applyRestore, flushPendingCapture]);

  const canUndo = index > 0;
  const canRedo = index < stack.length - 1;

  // ルーター用 peek（呼び出し時に最新 ref を読む）。undo は stack[index] を生んだ捕捉を、
  // redo は stack[index+1] を生んだ捕捉を取り消す/再適用するので、その seq を返す。
  const peekUndoSeq = useCallback(
    () => (indexRef.current > 0 ? seqStackRef.current[indexRef.current] ?? null : null),
    [],
  );
  const peekRedoSeq = useCallback(
    () =>
      indexRef.current < stackRef.current.length - 1
        ? seqStackRef.current[indexRef.current + 1] ?? null
        : null,
    [],
  );

  return { canUndo, canRedo, undo, redo, isRestoring, peekUndoSeq, peekRedoSeq };
}
