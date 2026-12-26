'use client';

import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import type { Stakeholder } from '@/lib/stakeholders';

type DeciderKey = 'sponsorStakeholderId' | 'approverStakeholderId';

const DECIDERS: { key: DeciderKey; label: string; hint: string }[] = [
  { key: 'sponsorStakeholderId', label: 'スポンサー', hint: '予算と後ろ盾を出す人' },
  { key: 'approverStakeholderId', label: '承認者', hint: '進めてよいと決める人' },
];

/** スポンサーと承認者を、ステークホルダー管理に登録した人から選ぶ。人の登録・編集はそちらの画面でする。 */
export function DeciderSection({
  stakeholders,
  value,
  loadError,
  stakeholderPage,
  onSelect,
}: {
  stakeholders: readonly Stakeholder[];
  value: Partial<Record<DeciderKey, string | null>>;
  loadError: string | null;
  stakeholderPage: string;
  onSelect: (key: DeciderKey, id: string | null) => void;
}) {
  return (
    <div className="space-y-3">
      {loadError ? (
        <p className="text-sm text-red-600">{loadError}</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {DECIDERS.map(({ key, label, hint }) => (
            <label key={key} className="block min-w-0 text-xs font-semibold text-gray-700">
              {label}
              <span className="ml-1.5 font-normal text-gray-500" aria-hidden="true">
                {hint}
              </span>
              <select
                aria-label={label}
                value={value[key] ?? ''}
                onChange={(e) => onSelect(key, e.target.value || null)}
                className="mt-1 h-9 w-full min-w-0 rounded-md border border-gray-200 bg-white px-2.5 text-sm font-normal text-gray-800 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="">まだ決まっていない</option>
                {stakeholders.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.affiliation ? `${s.name}（${s.affiliation}）` : s.name}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}
      <Link href={stakeholderPage} className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
        <ExternalLink className="h-3.5 w-3.5" />
        {`ステークホルダー管理を開く${loadError ? '' : `（${stakeholders.length}人）`}`}
      </Link>
    </div>
  );
}
