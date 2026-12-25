import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useFlowUndoRedo } from './use-flow-undo-redo';
import type { FlowData } from '@/components/flow-editor/flow-types';

const flowOf = (labels: string[]): FlowData => ({
  id: 'flow-1',
  name: 'テスト',
  depth: 0,
  nodes: labels.map((label, i) => ({
    id: `n${i}`,
    type: 'PROCESS',
    label,
    positionX: 10 * (i + 1),
    positionY: 10,
  })),
  edges: [],
  breadcrumbs: [],
});

type Call = { url: string; method: string; body: any };

describe('useFlowUndoRedo（フック挙動）', () => {
  let calls: Call[];
  let restoreOk: boolean;
  const getHeaders = () => ({ 'Content-Type': 'application/json' });

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    calls = [];
    restoreOk = true;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method ?? 'GET';
        calls.push({ url, method, body: init?.body ? JSON.parse(init.body as string) : undefined });
        if (url.endsWith('/restore')) return { ok: restoreOk, json: async () => ({}) } as Response;
        // GET /snapshots（DB 履歴なし） / POST /snapshots / PUT laneHeights
        return { ok: true, json: async () => [] } as unknown as Response;
      }),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  // baseline(A) 確立 → B を捕捉確定 → C を編集（debounce 待ち）の状態を作る。
  async function setup() {
    const refetch = vi.fn(async () => {});
    const onRestoreError = vi.fn();
    const hook = renderHook(
      ({ flowData }: { flowData: FlowData }) =>
        useFlowUndoRedo({ flowId: 'flow-1', flowData, getHeaders, refetch, onRestoreError }),
      { initialProps: { flowData: flowOf(['A']) } },
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    hook.rerender({ flowData: flowOf(['A', 'B']) });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500); // B を確定
    });
    return { hook, refetch, onRestoreError };
  }

  const restoreCalls = () => calls.filter((c) => c.url.endsWith('/restore'));

  it('編集直後（debounce 待ち）の Undo は直前の 1 手だけを取り消し、Redo で戻せる', async () => {
    const { hook } = await setup();
    expect(hook.result.current.canUndo).toBe(true);

    // C を追加し、400ms 経たないうちに Undo。
    hook.rerender({ flowData: flowOf(['A', 'B', 'C']) });
    await act(async () => {
      hook.result.current.undo();
      await vi.advanceTimersByTimeAsync(10);
    });

    // 復元先は「B まで」の状態（A まで 2 手戻ってはいけない）。
    const r = restoreCalls();
    expect(r).toHaveLength(1);
    expect(r[0].body.nodes.map((n: any) => n.label)).toEqual(['A', 'B']);
    // C は履歴に確定されているので Redo できる。
    expect(hook.result.current.canRedo).toBe(true);
    expect(hook.result.current.canUndo).toBe(true);
  });

  it('復元が失敗したら履歴位置を進めず、エラーを通知する', async () => {
    const { hook, onRestoreError, refetch } = await setup();
    restoreOk = false;
    await act(async () => {
      hook.result.current.undo();
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(onRestoreError).toHaveBeenCalledTimes(1);
    expect(refetch).not.toHaveBeenCalled();
    // 位置は据え置き: まだ Undo でき、Redo はできない。
    expect(hook.result.current.canUndo).toBe(true);
    expect(hook.result.current.canRedo).toBe(false);

    // 次に成功すれば、同じ 1 手（A の状態）へ戻る。
    restoreOk = true;
    await act(async () => {
      hook.result.current.undo();
      await vi.advanceTimersByTimeAsync(10);
    });
    const r = restoreCalls();
    expect(r[r.length - 1].body.nodes.map((n: any) => n.label)).toEqual(['A']);
    expect(hook.result.current.canUndo).toBe(false);
    expect(hook.result.current.canRedo).toBe(true);
  });

  it('スナップショットに width/height を載せて restore へ送る', async () => {
    const { hook } = await setup();
    await act(async () => {
      hook.result.current.undo();
      await vi.advanceTimersByTimeAsync(10);
    });
    const node = restoreCalls()[0].body.nodes[0];
    expect(node).toHaveProperty('width', null);
    expect(node).toHaveProperty('height', null);
  });

  it('捕捉のあとに付けた添付も、そのノードの削除を取り消すと戻す', async () => {
    const { hook } = await setup();
    const refs = {
      attachments: [{ attachmentId: 'a1', order: 0, caption: null }],
      knowledgeNodeIds: [],
      crudMappingIds: [],
      inboundLinkIds: [],
    };
    const withAttachment = flowOf(['A', 'B']);
    withAttachment.nodes[1] = { ...withAttachment.nodes[1], restoreRefs: refs };
    hook.rerender({ flowData: withAttachment }); // 添付した（Undo の 1 手にはならない）
    hook.rerender({ flowData: flowOf(['A']) }); // B を削除
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
      hook.result.current.undo();
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(restoreCalls()).toHaveLength(1);
    expect(restoreCalls()[0].body.nodes[1]).toMatchObject({ label: 'B', restoreRefs: refs });
  });
});
