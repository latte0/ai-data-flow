import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useBackgroundJob } from './use-background-job';

describe('useBackgroundJob', () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.useFakeTimers();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const failed = (status: number) => ({ ok: false, status, json: async () => ({ message: `NG ${status}` }) });
  const job = (status: string) => ({ ok: true, status: 200, json: async () => ({ id: 'j1', status }) });
  const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

  it.each([401, 403, 404])('%i は待っても直らないので、確認をやめて理由を返す', async (status) => {
    fetchMock.mockResolvedValue(failed(status));
    const { result } = renderHook(() => useBackgroundJob('j1'));
    await advance(10_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.current).toMatchObject({ polling: false, error: `NG ${status}` });
  });

  it.each([408, 429, 500, 503])('%i は一時的な失敗として続け、取得できたらエラーを消す', async (status) => {
    fetchMock.mockResolvedValueOnce(failed(status)).mockResolvedValue(job('SUCCEEDED'));
    const { result } = renderHook(() => useBackgroundJob('j1'));
    await advance(0);
    expect(result.current).toMatchObject({ polling: true, error: `NG ${status}` });
    await advance(1500);
    expect(result.current).toMatchObject({ polling: false, error: null, job: { status: 'SUCCEEDED' } });
  });

  it('通信エラーでも続ける', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('network')).mockResolvedValue(job('FAILED'));
    const { result } = renderHook(() => useBackgroundJob('j1'));
    await advance(1500);
    expect(result.current.job?.status).toBe('FAILED');
  });
});
