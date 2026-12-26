'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { applyCharterPatch } from '@/lib/charter-details';
import { charterApi, type ProjectCharter, type ProjectCharterInput } from '@/lib/pmbok';
import {
  createStakeholder,
  listStakeholders,
  updateStakeholder,
  type Stakeholder,
  type StakeholderInput,
} from '@/lib/stakeholders';

/** 保存待ちの1件。key が同じ入力は、新しいほうだけを送る。 */
type Entry = { revertOnError?: boolean } & (
  | { patch: ProjectCharterInput }
  | { stakeholderId: string; change: Partial<StakeholderInput> }
);

export interface SaveOptions {
  /** 失敗したら入力を残さず、保存されている値に戻す（選ぶだけの欄に使う）。 */
  revertOnError?: boolean;
}

const messageOf = (e: unknown) => {
  // fetch は、つながらないときに英語の TypeError を投げる。
  if (e instanceof TypeError) return '通信できませんでした';
  return e instanceof Error ? e.message : '保存に失敗しました';
};

/**
 * 「背景・目的」ページの読み込みと自動保存。
 *
 *  - 変えた項目だけを、1件ずつ順番に送る（後から送った古い内容で上書きしないため）。
 *  - 送る前・送信中・失敗した入力も画面に重ねて見せる。失敗した文章は消さず、
 *    次の保存か「もう一度保存」で送り直す。
 *  - 保存できていない入力があるときは、ページを閉じる前に確かめる。
 */
export function useBackgroundData(projectId: string) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savedCharter, setSavedCharter] = useState<ProjectCharter | null>(null);
  const [savedPeople, setSavedPeople] = useState<Stakeholder[]>([]);
  const [stakeholderError, setStakeholderError] = useState<string | null>(null);

  // 送信の処理は ref を正とし、画面用に写しを state に持つ。
  const queue = useRef(new Map<string, Entry>());
  const running = useRef(false);
  const [unsaved, setUnsaved] = useState<Entry[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [charter, people] = await Promise.allSettled([
        charterApi.get(projectId),
        listStakeholders(projectId),
      ]);
      if (cancelled) return;
      if (charter.status === 'fulfilled') setSavedCharter(charter.value);
      else setLoadError(messageOf(charter.reason));
      if (people.status === 'fulfilled') setSavedPeople(people.value);
      else setStakeholderError(messageOf(people.reason));
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const flush = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setSaving(true);
    setError(null);
    const tried = new Set<Entry>();
    for (;;) {
      const next = Array.from(queue.current).find(([, entry]) => !tried.has(entry));
      if (!next) break;
      const [key, entry] = next;
      tried.add(entry);
      let done = true;
      try {
        if ('patch' in entry) {
          setSavedCharter(await charterApi.upsert(projectId, entry.patch));
        } else {
          const person = await updateStakeholder(entry.stakeholderId, entry.change);
          setSavedPeople((prev) => prev.map((s) => (s.id === person.id ? person : s)));
        }
      } catch (e) {
        setError(messageOf(e));
        done = !!entry.revertOnError;
      }
      // 送っている間に同じ項目が直されていたら、新しいほうを残す。
      if (done && queue.current.get(key) === entry) queue.current.delete(key);
      setUnsaved(Array.from(queue.current.values()));
    }
    running.current = false;
    setSaving(false);
  }, [projectId]);

  const enqueue = useCallback(
    (key: string, entry: Entry) => {
      // 同じ項目（行を消すときは、その行の列すべて）の古い入力は送らない。
      for (const old of Array.from(queue.current.keys())) {
        if (old === key || old.startsWith(`${key}:`)) queue.current.delete(old);
      }
      queue.current.set(key, entry);
      setUnsaved(Array.from(queue.current.values()));
      void flush();
    },
    [flush],
  );

  const saveCharter = useCallback(
    (key: string, patch: ProjectCharterInput, options: SaveOptions = {}) =>
      enqueue(key, { patch, ...options }),
    [enqueue],
  );

  const saveStakeholder = useCallback(
    (id: string, change: Partial<StakeholderInput>, options: SaveOptions = {}) =>
      enqueue(`stakeholder:${id}:${Object.keys(change).join()}`, {
        stakeholderId: id,
        change,
        ...options,
      }),
    [enqueue],
  );

  const addStakeholder = useCallback(
    async (input: StakeholderInput) => {
      const person = await createStakeholder(projectId, input);
      setSavedPeople((prev) => [...prev, person]);
    },
    [projectId],
  );

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      // 書きかけの欄から離れたことにして保存を始める。
      (document.activeElement as HTMLElement | null)?.blur?.();
      if (queue.current.size === 0) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  const charter = useMemo(
    () =>
      unsaved.reduce(
        (now, entry) => ('patch' in entry ? applyCharterPatch(now, entry.patch) : now),
        savedCharter,
      ),
    [savedCharter, unsaved],
  );
  const stakeholders = useMemo(
    () =>
      savedPeople.map((person) =>
        unsaved.reduce(
          (now, entry) =>
            'stakeholderId' in entry && entry.stakeholderId === now.id
              ? { ...now, ...entry.change }
              : now,
          person,
        ),
      ),
    [savedPeople, unsaved],
  );

  return {
    loading,
    loadError,
    charter,
    stakeholders,
    stakeholderError,
    saving,
    error,
    unsavedCount: unsaved.length,
    retry: () => void flush(),
    saveCharter,
    saveStakeholder,
    addStakeholder,
  };
}
