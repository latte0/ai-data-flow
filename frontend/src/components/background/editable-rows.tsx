'use client';

import { useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useReadOnly } from '@/components/read-only-context';
import { AutosaveText } from './autosave-text';

export interface RowColumn {
  key: string;
  label: string;
  example: string;
  /** 広い画面での幅（grid の列の指定。既定は 1fr） */
  width?: string;
}

/**
 * 行を足せる表。列ごとに自動保存する。
 * 狭い画面では1行を1枚のカードにして、列の名前を欄の上に出す。
 */
export function EditableRows({
  title,
  addLabel,
  columns,
  rows,
  onChange,
  onDelete,
}: {
  title: string;
  addLabel: string;
  columns: readonly RowColumn[];
  rows: readonly { id: string }[];
  /** 列を1つ書き換えた（新しい行もここで初めて保存される） */
  onChange: (id: string, change: Record<string, string>) => void;
  onDelete: (id: string) => void;
}) {
  const { canEdit } = useReadOnly();
  // 足したばかりで、まだ何も書いていない行。
  const [added, setAdded] = useState<string[]>([]);
  // 保存の順番で行が入れ替わらないよう、最初に見えた順を覚えておく。
  const order = useRef<string[]>([]);

  const cellsOf = new Map(
    [...added.map((id) => ({ id })), ...rows].map((row) => [row.id, row as Record<string, string>]),
  );
  order.current = Array.from(new Set([...order.current, ...Array.from(cellsOf.keys())])).filter((id) =>
    cellsOf.has(id),
  );
  const shown = order.current.map((id) => cellsOf.get(id)!);

  const remove = (row: Record<string, string>, label: string) => {
    const saved = rows.some((r) => r.id === row.id);
    const filled = columns.some(({ key }) => row[key]?.trim());
    if (filled && !window.confirm(`${title}の${label}を削除しますか？`)) return;
    setAdded((prev) => prev.filter((id) => id !== row.id));
    if (saved) onDelete(row.id);
  };

  const template = {
    '--cols': `${columns.map((c) => c.width ?? 'minmax(0,1fr)').join(' ')} 1.75rem`,
  } as React.CSSProperties;
  const grid = 'md:grid md:grid-cols-[var(--cols)] md:gap-x-2';

  return (
    <section aria-label={title} style={template} className="space-y-2">
      <h3 className="text-xs font-semibold text-gray-700">{title}</h3>
      {shown.length > 0 ? (
        <div className={`hidden ${grid}`} aria-hidden="true">
          {columns.map((c) => (
            <span key={c.key} className="px-0.5 text-xs font-medium text-gray-500">
              {c.label}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-xs text-gray-500">
          {canEdit ? `${columns.map((c) => c.label).join('・')}を1行ずつ書きます。` : '（未記入）'}
        </p>
      )}
      {shown.map((row, index) => {
        const label = `${index + 1}行目`;
        return (
          <div
            key={row.id}
            className={`relative grid grid-cols-2 gap-2 rounded-md border border-gray-200 p-3 md:border-0 md:p-0 ${grid}`}
          >
            {columns.map((c, i) => (
              <div key={c.key} className={i === 0 ? 'col-span-2 min-w-0 md:col-span-1' : 'min-w-0'}>
                <span className="mb-1 block text-xs font-medium text-gray-500 md:hidden" aria-hidden="true">
                  {c.label}
                </span>
                <AutosaveText
                  label={`${label}の${c.label}`}
                  value={row[c.key] ?? ''}
                  placeholder={c.example}
                  autoFocus={i === 0 && added.includes(row.id) && !rows.some((r) => r.id === row.id)}
                  onSave={(value) => onChange(row.id, { [c.key]: value })}
                />
              </div>
            ))}
            {canEdit && (
              <button
                type="button"
                onClick={() => remove(row, label)}
                aria-label={`${label}を削除`}
                title="この行を削除"
                className="absolute right-1.5 top-1 rounded p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 md:static md:mt-0.5 md:self-start md:justify-self-center"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        );
      })}
      {canEdit && (
        <button
          type="button"
          onClick={() => setAdded((prev) => [...prev, crypto.randomUUID()])}
          className="inline-flex items-center gap-1 rounded-md border border-dashed border-gray-300 px-2.5 py-1.5 text-xs text-gray-600 hover:border-primary hover:text-primary"
        >
          <Plus className="h-3.5 w-3.5" />
          {addLabel}
        </button>
      )}
    </section>
  );
}
