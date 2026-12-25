'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Monitor, Plus, X } from 'lucide-react';
import { pageScreenshotApi, type PageScreenshot } from '@/lib/page-screenshots';
import type { NodeScreen } from './flow-types';

/** 保存時に送る形。画面の並び順は配列の順。 */
export type NodeScreenInput = { slug: string; label?: string | null };

const imageOf = (s: PageScreenshot) =>
  s.blobUrl ?? (s.source === 'IMAGE_URL' ? s.linkUrl : null);

/** ノード上の「画面」バッジ。ホバーでスクリーンショットを拡大プレビューする。 */
export function NodeScreenBadge({ screens }: { screens: NodeScreen[] }) {
  if (screens.length === 0) return null;
  const preview = screens.find((s) => s.imageUrl);
  return (
    <span className="group/screen nodrag relative flex min-w-0 items-center gap-0.5 text-[10px] text-blue-600">
      <Monitor className="h-2.5 w-2.5 shrink-0" />
      <span className="max-w-[96px] truncate">
        {screens.length === 1 ? screens[0].label || screens[0].slug : `画面 ${screens.length}`}
      </span>
      <span className="pointer-events-none invisible absolute left-1/2 top-4 z-50 w-64 -translate-x-1/2 rounded-lg border border-gray-200 bg-white p-2 text-left opacity-0 shadow-xl transition-opacity duration-100 group-hover/screen:visible group-hover/screen:opacity-100">
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview.imageUrl!}
            alt={preview.label || preview.slug}
            className="mb-1.5 max-h-44 w-full rounded border border-gray-100 object-contain"
          />
        )}
        {screens.map((s) => (
          <span key={s.slug} className="block truncate text-[11px] text-gray-700">
            {s.label ? `${s.label} ` : ''}
            <span className="font-mono text-[10px] text-gray-400">{s.slug}</span>
          </span>
        ))}
      </span>
    </span>
  );
}

/**
 * ノードのプロパティ内「画面」欄。この工程で使う画面を、ページ別スクリーンショットの
 * slug から選んで紐づける。まだ画像の無い画面（TOBE など）も slug を直接入力して紐づけられる。
 */
export function NodeScreensSection({
  screens,
  projectId,
  onSave,
}: {
  screens: NodeScreen[];
  projectId?: string;
  onSave?: (screens: NodeScreenInput[]) => Promise<void> | void;
}) {
  const [shots, setShots] = useState<PageScreenshot[]>([]);
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!adding || !projectId) return;
    let cancelled = false;
    pageScreenshotApi
      .list(projectId)
      .then((r) => !cancelled && setShots(r.items))
      .catch(() => !cancelled && setShots([]));
    return () => {
      cancelled = true;
    };
  }, [adding, projectId]);

  // slug ごとに代表 1 枚。既に紐づいている画面は候補から外す。
  const candidates = useMemo(() => {
    const linked = new Set(screens.map((s) => s.slug));
    const bySlug = new Map<string, PageScreenshot>();
    for (const s of shots) {
      if (!linked.has(s.slug) && !bySlug.has(s.slug)) bySlug.set(s.slug, s);
    }
    const q = query.trim().toLowerCase();
    return Array.from(bySlug.values()).filter(
      (s) => !q || s.slug.toLowerCase().includes(q) || s.caption.toLowerCase().includes(q),
    );
  }, [shots, screens, query]);

  const typed = query.trim();
  const typedSlug = typed && (typed.startsWith('/') ? typed : `/${typed}`);
  const canAddTyped =
    !!typedSlug &&
    !candidates.some((c) => c.slug === typedSlug) &&
    !screens.some((s) => s.slug === typedSlug);

  const save = async (next: NodeScreenInput[]) => {
    if (!onSave) return;
    setSaving(true);
    try {
      await onSave(next);
    } finally {
      setSaving(false);
    }
  };
  const current = screens.map((s) => ({ slug: s.slug, label: s.label }));
  const add = async (slug: string) => {
    setQuery('');
    await save([...current, { slug }]);
  };

  if (!onSave && screens.length === 0) return null;

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[11px] font-medium text-gray-500">画面（この工程で使うページ）</span>
        {projectId && (
          <Link
            href={`/dashboard/projects/${projectId}/page-screenshots`}
            target="_blank"
            className="flex items-center gap-0.5 text-[11px] text-blue-600 hover:underline"
          >
            画面一覧
            <ExternalLink className="h-3 w-3" />
          </Link>
        )}
      </div>

      <ul className="space-y-1">
        {screens.map((s) => (
          <li key={s.slug} className="flex items-center gap-2 rounded border border-gray-200 p-1.5">
            <Thumbnail url={s.imageUrl} alt={s.label || s.slug} />
            <div className="min-w-0 flex-1">
              {onSave ? (
                <input
                  defaultValue={s.label ?? ''}
                  placeholder="画面名（任意）"
                  aria-label={`${s.slug} の画面名`}
                  onBlur={(e) => {
                    const label = e.target.value.trim() || null;
                    if (label === s.label) return;
                    void save(current.map((c) => (c.slug === s.slug ? { ...c, label } : c)));
                  }}
                  className="w-full rounded border border-transparent px-1 text-xs text-gray-800 hover:border-gray-200 focus:border-blue-400 focus:outline-none"
                />
              ) : (
                s.label && <div className="truncate px-1 text-xs text-gray-800">{s.label}</div>
              )}
              <div className="truncate px-1 font-mono text-[10px] text-gray-400">
                {s.slug}
                {!s.hasScreenshot && '（画像なし）'}
              </div>
            </div>
            {s.figmaUrl && (
              <a
                href={s.figmaUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[10px] text-blue-600 hover:underline"
              >
                Figma
              </a>
            )}
            {onSave && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void save(current.filter((c) => c.slug !== s.slug))}
                className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                title="紐づけを外す"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </li>
        ))}
      </ul>

      {onSave && !adding && (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="mt-1 flex items-center gap-1 text-xs text-blue-600 hover:underline"
        >
          <Plus className="h-3.5 w-3.5" />
          画面を紐づける
        </button>
      )}
      {onSave && adding && (
        <div className="mt-1 rounded border border-gray-200 p-1.5">
          <div className="flex items-center gap-1">
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setAdding(false);
                if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                e.preventDefault();
                if (canAddTyped) void add(typedSlug);
                else if (candidates.length > 0) void add(candidates[0].slug);
              }}
              placeholder="ページを検索 / パスを入力（例: /orders/new）"
              className="min-w-0 flex-1 rounded border border-gray-300 px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-400"
            />
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="rounded p-1 text-gray-400 hover:bg-gray-100"
              title="閉じる"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-1 max-h-48 overflow-auto">
            {canAddTyped && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void add(typedSlug)}
                className="flex w-full items-center gap-2 rounded px-1.5 py-1 text-left text-xs hover:bg-blue-50"
              >
                <Plus className="h-3.5 w-3.5 text-blue-600" />
                <span className="truncate">
                  <span className="font-mono">{typedSlug}</span> を紐づける
                </span>
              </button>
            )}
            {candidates.map((c) => (
              <button
                key={c.slug}
                type="button"
                disabled={saving}
                onClick={() => void add(c.slug)}
                className="flex w-full items-center gap-2 rounded px-1.5 py-1 text-left hover:bg-blue-50"
              >
                <Thumbnail url={imageOf(c)} alt={c.slug} />
                <span className="truncate font-mono text-[11px] text-gray-700">{c.slug}</span>
              </button>
            ))}
            {!canAddTyped && candidates.length === 0 && (
              <p className="px-1.5 py-1 text-[11px] text-gray-400">
                候補がありません。パスを入力すると、画像のない画面も紐づけられます。
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Thumbnail({ url, alt }: { url: string | null; alt: string }) {
  if (!url) {
    return (
      <span className="flex h-8 w-12 shrink-0 items-center justify-center rounded bg-gray-100 text-gray-300">
        <Monitor className="h-4 w-4" />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      loading="lazy"
      className="h-8 w-12 shrink-0 rounded border border-gray-100 object-cover object-top"
    />
  );
}
