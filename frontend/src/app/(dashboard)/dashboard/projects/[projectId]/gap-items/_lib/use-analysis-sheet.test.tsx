import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAnalysisSheet } from './use-analysis-sheet';

type Row = { code: string; amount: string };

const INITIAL: Row[] = [{ code: '', amount: '' }];

describe('useAnalysisSheet', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('サーバーが付けた id を除いて保存する（再保存が 400 にならない）', async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
      new Response(
        JSON.stringify({
          rows: init?.method === 'PUT' ? [] : [{ id: 'r1', code: 'PRD-1', amount: '10', order: 0 }],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() =>
      useAnalysisSheet<Row>('p1', 'analysis-pareto', INITIAL),
    );
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(() => result.current.save());

    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT');
    expect(JSON.parse(String(put?.[1]?.body))).toEqual({
      rows: [{ code: 'PRD-1', amount: '10', order: 0 }],
    });
    expect(result.current.savedAt).not.toBeNull();
  });

  it('保存に失敗したら error を返す', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) =>
        init?.method === 'PUT'
          ? new Response('{}', { status: 500 })
          : new Response('{"rows":[]}', { status: 200 }),
      ),
    );
    const { result } = renderHook(() =>
      useAnalysisSheet<Row>('p1', 'analysis-pareto', INITIAL),
    );
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(() => result.current.save());
    expect(result.current.error).toBe('保存に失敗しました');
    expect(result.current.savedAt).toBeNull();
  });
});
