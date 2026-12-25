import { afterEach, describe, expect, it, vi } from 'vitest';
import { watchSessionExpiry } from './session';

const API = 'http://localhost:5021';

describe('watchSessionExpiry', () => {
  afterEach(() => vi.unstubAllGlobals());

  const setup = (status: number) => {
    const original = vi.fn(async () => ({ status }));
    vi.stubGlobal('fetch', original);
    const onExpired = vi.fn();
    const stop = watchSessionExpiry(onExpired);
    return { original, onExpired, stop };
  };

  it('自分の API が 401 を返したときだけ知らせ、応答はそのまま呼び出し元へ返す', async () => {
    const { onExpired, stop } = setup(401);
    expect((await fetch(`${API}/api/projects/p1`)).status).toBe(401);
    expect(onExpired).toHaveBeenCalledTimes(1);
    await fetch('https://example.com/api/x');
    await fetch(`${API}/api/auth/login`, { method: 'POST' }); // パスワード違いの 401
    expect(onExpired).toHaveBeenCalledTimes(1);
    stop();
  });

  it.each([200, 403, 500])('%i では知らせない', async (status) => {
    const { onExpired, stop } = setup(status);
    await fetch(`${API}/api/projects/p1`);
    expect(onExpired).not.toHaveBeenCalled();
    stop();
  });

  it('止めたら元の fetch に戻る', () => {
    const { original, stop } = setup(200);
    expect(window.fetch).not.toBe(original);
    stop();
    expect(window.fetch).toBe(original);
  });
});
