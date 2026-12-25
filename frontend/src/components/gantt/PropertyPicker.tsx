'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PickerOption {
  value: string;
  label: string;
  /** 表示をバッジにするときのクラス（taskStatusLabels などの color）。 */
  color?: string;
}

const WIDTH = 220;
const MAX_HEIGHT = 280;

/**
 * プロパティの値を選ぶ小さなメニュー。検索でき、`creatable` なら入力した名前をそのまま使える。
 * 表の中（overflow のある領域）や全画面表示でも切れないよう、body 直下に描く。
 */
export function PropertyPicker({
  value,
  options,
  onChange,
  children,
  disabled = false,
  creatable = false,
  clearLabel,
  label,
  className,
}: {
  value: string;
  options: PickerOption[];
  /** 未設定を選んだときは ''。 */
  onChange: (value: string) => void;
  children: ReactNode;
  disabled?: boolean;
  creatable?: boolean;
  /** 指定すると、先頭に「未設定」の選択肢を出す。 */
  clearLabel?: string;
  label: string;
  className?: string;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState<React.CSSProperties>({ left: 0, top: 0 });

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: Array<PickerOption & { create?: boolean }> = options.filter(
      (o) => !q || o.label.toLowerCase().includes(q),
    );
    if (clearLabel && !q) list.unshift({ value: '', label: clearLabel });
    if (creatable && q && !options.some((o) => o.label.toLowerCase() === q)) {
      list.push({ value: query.trim(), label: query.trim(), create: true });
    }
    return list;
  }, [options, query, clearLabel, creatable]);

  useLayoutEffect(() => {
    if (!open) return;
    const rect = triggerRef.current!.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom;
    const upward = below < MAX_HEIGHT + 8 && rect.top > below;
    setPosition({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - WIDTH - 8)),
      // 上に開くときは下端を固定する（候補が絞られて縮んでも、ボタンから離れない）。
      ...(upward ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
    });
  }, [open]);

  // 検索欄があれば検索欄（autoFocus）、無ければ一覧。どちらでも矢印キーと Esc が効くようにする。
  useLayoutEffect(() => {
    if (open && !menuRef.current?.contains(document.activeElement)) listRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      const target = e.target as Node;
      if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      setOpen(false);
    };
    window.addEventListener('pointerdown', outside, true);
    window.addEventListener('scroll', outside, true);
    window.addEventListener('resize', outside);
    return () => {
      window.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('scroll', outside, true);
      window.removeEventListener('resize', outside);
    };
  }, [open]);

  const choose = (next: string) => {
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
    if (next !== value) onChange(next);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setQuery('');
          setActive(0);
          setOpen((v) => !v);
        }}
        className={cn(
          'flex min-w-0 items-center text-left',
          disabled ? 'cursor-default' : 'cursor-pointer hover:bg-gray-100',
          className,
        )}
      >
        {children}
      </button>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            style={{ ...position, width: WIDTH, maxHeight: MAX_HEIGHT }}
            className="fixed z-[90] flex flex-col rounded-md border border-gray-200 bg-white text-gray-800 shadow-lg"
          >
            {(creatable || options.length > 6) && (
              <input
                autoFocus
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                placeholder={creatable ? '検索 / 新しい名前を入力' : '検索'}
                className="m-1.5 rounded border border-gray-200 px-2 py-1 text-xs focus:border-blue-400 focus:outline-none"
                onKeyDown={(e) => onKeyDown(e)}
              />
            )}
            <div
              role="listbox"
              aria-label={label}
              tabIndex={-1}
              ref={listRef}
              onKeyDown={onKeyDown}
              className="min-h-0 flex-1 overflow-y-auto p-1 focus:outline-none"
            >
              {items.map((o, i) => (
                <button
                  key={`${o.create ? 'new:' : ''}${o.value}`}
                  type="button"
                  role="option"
                  aria-selected={o.value === value}
                  tabIndex={-1}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(o.value)}
                  className={cn(
                    'flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs',
                    i === active && 'bg-gray-100',
                  )}
                >
                  {o.create && <Plus className="h-3.5 w-3.5 shrink-0 text-blue-600" />}
                  <span
                    className={cn(
                      'min-w-0 truncate',
                      o.color && `rounded border px-1.5 py-0.5 ${o.color}`,
                      o.value === '' && 'text-gray-400',
                    )}
                  >
                    {o.create ? `「${o.label}」を追加` : o.label}
                  </span>
                  {o.value === value && !o.create && (
                    <Check className="ml-auto h-3.5 w-3.5 shrink-0 text-blue-600" />
                  )}
                </button>
              ))}
              {items.length === 0 && (
                <p className="px-2 py-1.5 text-xs text-gray-400">候補がありません</p>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );

  function onKeyDown(e: React.KeyboardEvent) {
    e.stopPropagation();
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((a) => (items.length ? (a + step + items.length) % items.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (items[active]) choose(items[active].value);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus({ preventScroll: true });
    }
  }
}
