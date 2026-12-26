import type { ReactNode } from 'react';
import { RiskSize } from './risk-size';

/** 候補1件。チェックと大きさ、くわしい内容を並べる。 */
export function RiskCandidate({
  title,
  probability,
  impact,
  rows,
  checked,
  disabled,
  onToggle,
}: {
  title: string;
  probability: number | null | undefined;
  impact: number | null | undefined;
  /** 見出しと中身。中身がないものは出さない */
  rows: ReadonlyArray<readonly [string, ReactNode]>;
  checked: boolean;
  disabled: boolean;
  onToggle: (on: boolean) => void;
}) {
  return (
    <li className="rounded-lg border border-gray-200 p-3">
      <label className="flex cursor-pointer items-start gap-2.5">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onToggle(e.target.checked)}
          className="mt-1 h-4 w-4 shrink-0"
        />
        <span className="min-w-0 flex-1 text-sm font-semibold text-gray-900">{title}</span>
        <RiskSize probability={probability} impact={impact} />
      </label>
      <dl className="mt-2 grid gap-x-3 gap-y-1 pl-6 text-sm text-gray-700 sm:grid-cols-[7rem_1fr]">
        {rows.map(
          ([label, content]) =>
            content && (
              <div key={label} className="contents">
                <dt className="text-xs leading-6 text-gray-500">{label}</dt>
                <dd className="leading-6">{content}</dd>
              </div>
            ),
        )}
      </dl>
    </li>
  );
}

export const planText = (strategy: string | null | undefined, plan: string | null | undefined) =>
  [strategy && `【${strategy}】`, plan].filter(Boolean).join('');
