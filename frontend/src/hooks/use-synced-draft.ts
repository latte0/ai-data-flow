import { useEffect, useRef, useState } from 'react';
import { rebaseDraft } from '@/lib/draft';

/** 保存済みの値に追従する入力欄の下書き。入力中の内容は、再読み込みされても残る。 */
export function useSyncedDraft(saved: string): [string, (value: string) => void] {
  const [draft, setDraft] = useState(saved);
  const prevSaved = useRef(saved);
  useEffect(() => {
    const prev = prevSaved.current;
    prevSaved.current = saved;
    setDraft((d) => rebaseDraft(d, prev, saved));
  }, [saved]);
  return [draft, setDraft];
}
