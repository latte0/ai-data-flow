'use client';

// 確認事項・ご意見と決定の記録で使う、中央に出る枠と入力欄。見た目は実会議（議事録）のモーダルに合わせる。

import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CONFIDENCE_LABELS, type Confidence } from '@/lib/record-fields';

export const inputClass =
  'w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:bg-gray-50 disabled:text-gray-600';

export const primaryButton =
  'inline-flex items-center gap-1.5 rounded-md bg-[#050f3e] px-3 py-1.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50';
export const subtleButton =
  'inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50';

export function RecordModal({
  title,
  icon,
  onClose,
  footer,
  children,
  wide = false,
  onTop = false,
}: {
  title: ReactNode;
  icon?: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
  wide?: boolean;
  /** ほかのモーダルの上に重ねる */
  onTop?: boolean;
}) {
  const close = useRef(onClose);
  close.current = onClose;
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.isComposing || e.defaultPrevented) return;
      e.preventDefault();
      close.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      before?.focus?.();
    };
  }, []);

  return (
    <div className={cn('fixed inset-0 !m-0 flex items-center justify-center bg-black/40 p-2 sm:p-4', onTop ? 'z-[60]' : 'z-50')}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className={cn(
          'flex max-h-[92vh] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-xl focus:outline-none',
          wide ? 'max-w-4xl' : 'max-w-2xl',
        )}
      >
        <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-5 py-3">
          <h3 className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-[#050f3e]">
            {icon}
            <span className="truncate">{title}</span>
          </h3>
          <button type="button" onClick={onClose} className="rounded p-1 text-gray-500 hover:bg-gray-100" aria-label="閉じる">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-3 overflow-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-200 px-5 py-3">{footer}</div>
        )}
      </div>
    </div>
  );
}

export function Field({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="block text-[11px] font-medium text-gray-500">
        {label}
        {required && <span className="ml-1 text-rose-500">*</span>}
        {hint && <span className="ml-1.5 font-normal text-gray-400">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return children ? (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      {children}
    </div>
  ) : null;
}

/** 番号・出どころ・確かさ（下書きは文字で持つ）。 */
export interface SharedDraft {
  requirementCodes: string;
  screenCodes: string;
  externalRef: string;
  sourceTitle: string;
  sourceDate: string;
  sourcePlace: string;
  confidence: Confidence | '';
}

export function SharedFields({
  draft,
  set,
}: {
  draft: SharedDraft;
  set: (key: keyof SharedDraft, value: string) => void;
}) {
  const text = (key: keyof SharedDraft, placeholder?: string) => (
    <input value={draft[key]} onChange={(e) => set(key, e.target.value)} placeholder={placeholder} className={inputClass} />
  );
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="関係する要求の番号" hint="「、」で区切る">{text('requirementCodes', '例：REQ-001、REQ-002')}</Field>
        <Field label="関係する画面の番号" hint="「、」で区切る">{text('screenCodes', '例：S-01')}</Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="出どころ（資料名）">{text('sourceTitle', '例：質問表')}</Field>
        <Field label="出どころの日付">{text('sourceDate', '例：2026-04-01')}</Field>
        <Field label="出どころの箇所">{text('sourcePlace', '例：3ページ')}</Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="確かさ">
          <select value={draft.confidence} onChange={(e) => set('confidence', e.target.value)} className={inputClass}>
            <option value="">（未設定）</option>
            {Object.entries(CONFIDENCE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </Field>
        <Field label="番号" hint="取り込みで同じ番号が来たら更新する">{text('externalRef', '例：Q-001')}</Field>
      </div>
    </>
  );
}
