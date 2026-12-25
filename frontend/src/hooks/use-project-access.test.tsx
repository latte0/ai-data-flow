import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { invalidateProjectAccess, useProjectAccess } from './use-project-access';

describe('useProjectAccess のキャッシュ', () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    invalidateProjectAccess();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  const visit = async () => {
    const { result, unmount } = renderHook(() => useProjectAccess('p1'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    const { level } = result.current;
    unmount();
    return level;
  };
  const edit = { ok: true, status: 200, json: async () => ({ accessLevel: 'EDIT' }) };

  it.each([
    ['通信エラー', () => Promise.reject(new TypeError('network'))],
    ['サーバーエラー', () => Promise.resolve({ ok: false, status: 500 })],
    ['ログイン切れ', () => Promise.resolve({ ok: false, status: 401 })],
  ])('%s は覚えず、次に開いたときに取り直す', async (_label, fail) => {
    fetchMock.mockImplementationOnce(fail).mockResolvedValue(edit);
    expect(await visit()).toBeNull();
    expect(await visit()).toBe('EDIT');
  });

  it('権限なし（403）と取得できた権限は覚えておく', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 403 }).mockResolvedValue(edit);
    expect(await visit()).toBeNull();
    expect(await visit()).toBeNull();
    invalidateProjectAccess('p1');
    expect(await visit()).toBe('EDIT');
    expect(await visit()).toBe('EDIT');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
