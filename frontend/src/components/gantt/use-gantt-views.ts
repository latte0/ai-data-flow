'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { API_URL } from '@/lib/tasks';
import { normalizeGanttViews, type GanttView, type GanttViewState } from '@/lib/gantt-view';

function headers(): Record<string, string> {
  const token = localStorage.getItem('accessToken');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/**
 * ガントのビュー（ユーザー単位・プロジェクト別）。変更は少し待ってまとめて保存する。
 * 読み込みに失敗したときは既定のビューで動かし、保存済みの内容を上書きしないよう保存もしない。
 */
export function useGanttViews(projectId: string) {
  const settingsKey = `ganttViews:${projectId}`;
  const [state, setState] = useState<GanttViewState>(() => normalizeGanttViews(null));
  const canSave = useRef(false);
  const edited = useRef(false);
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; send: () => void } | null>(null);

  useEffect(() => {
    let cancelled = false;
    canSave.current = false;
    fetch(`${API_URL}/api/user-settings`, { headers: headers() })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data) => {
        if (cancelled) return;
        setState(normalizeGanttViews(data.settings?.[settingsKey]));
        canSave.current = true;
      })
      .catch((err) => console.error('Failed to load gantt views:', err));
    return () => {
      cancelled = true;
      // 画面を離れるときは、待っている保存をすぐに送る。
      if (pending.current) {
        clearTimeout(pending.current.timer);
        pending.current.send();
      }
    };
  }, [settingsKey]);

  // 読み込みで入った値は保存し直さず、ユーザーが変えたときだけ保存する。
  useEffect(() => {
    if (!edited.current || !canSave.current) return;
    edited.current = false;
    if (pending.current) clearTimeout(pending.current.timer);
    const send = () => {
      pending.current = null;
      fetch(`${API_URL}/api/user-settings/preferences`, {
        method: 'PUT',
        headers: headers(),
        keepalive: true,
        body: JSON.stringify({ settings: { [settingsKey]: state } }),
      }).catch((err) => console.error('Failed to save gantt views:', err));
    };
    pending.current = { timer: setTimeout(send, 600), send };
  }, [state, settingsKey]);

  const update = useCallback((change: (prev: GanttViewState) => GanttViewState) => {
    edited.current = true;
    setState(change);
  }, []);

  const active = state.views.find((v) => v.id === state.activeId) ?? state.views[0];
  const patchView = useCallback(
    (patch: Partial<GanttView>) =>
      update((prev) => ({
        ...prev,
        views: prev.views.map((v) => (v.id === prev.activeId ? { ...v, ...patch } : v)),
      })),
    [update],
  );
  return { state, active, update, patchView };
}
