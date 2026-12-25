import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';

const nav = vi.hoisted(() => ({ pathname: '/login' }));
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }));

import { ProjectProvider, useProject } from './ProjectContext';

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });

describe('ProjectProvider', () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    localStorage.clear();
    nav.pathname = '/login';
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('ログイン前は取得せず、ログインして /dashboard に入ったら会社一覧を取得する', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      ok(url.endsWith('/organizations') ? [{ id: 'o1', name: 'A社' }] : []),
    );
    const { result, rerender } = renderHook(() => useProject(), { wrapper: ProjectProvider });
    expect(fetchMock).not.toHaveBeenCalled();

    localStorage.setItem('accessToken', 't');
    nav.pathname = '/dashboard';
    rerender();
    await waitFor(() => expect(result.current.selectedOrganization?.id).toBe('o1'));

    // 画面を移るだけでは取り直さない
    const calls = fetchMock.mock.calls.length;
    nav.pathname = '/dashboard/projects';
    rerender();
    expect(fetchMock.mock.calls.length).toBe(calls);
  });

  it('会社を続けて切り替えたとき、遅れて届いた前の会社の一覧で上書きしない', async () => {
    nav.pathname = '/dashboard';
    localStorage.setItem('accessToken', 't');
    const slow: Array<(v: unknown) => void> = [];
    fetchMock.mockImplementation((url: string) => {
      if (url.endsWith('/organizations')) return Promise.resolve(ok([{ id: 'o1' }, { id: 'o2' }]));
      if (url.includes('/o1/')) return new Promise((resolve) => slow.push(resolve));
      return Promise.resolve(ok([{ id: 'p-o2-a' }, { id: 'p-o2-b' }]));
    });
    const { result } = renderHook(() => useProject(), { wrapper: ProjectProvider });
    await waitFor(() => expect(result.current.organizations).toHaveLength(2));

    act(() => result.current.selectOrganization({ id: 'o1' } as never));
    act(() => result.current.selectOrganization({ id: 'o2' } as never));
    await waitFor(() => expect(result.current.projects.map((p) => p.id)).toEqual(['p-o2-a', 'p-o2-b']));
    await act(async () => slow.forEach((resolve) => resolve(ok([{ id: 'p-o1' }]))));

    expect(result.current.projects.map((p) => p.id)).toEqual(['p-o2-a', 'p-o2-b']);
    expect(result.current.selectedProject).toBeNull();
  });
});
