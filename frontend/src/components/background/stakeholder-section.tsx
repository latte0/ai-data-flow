'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Loader2, Plus } from 'lucide-react';
import { useReadOnly } from '@/components/read-only-context';
import { cn } from '@/lib/utils';
import {
  INFLUENCE_LEVELS,
  SIDES,
  SUPPORT_LEVELS,
  normalizeSide,
  sideMeta,
  type Side,
  type Stakeholder,
  type StakeholderInput,
} from '@/lib/stakeholders';
import { AutosaveText } from './autosave-text';
import { TextToggle } from './text-toggle';
import type { SaveOptions } from './use-background-data';

/** 最初に出す人数。多い案件でページが長くなりすぎないように。 */
const FIRST_COUNT = 10;

const FIELD =
  'h-9 w-full min-w-0 rounded-md border border-gray-200 bg-white px-2.5 text-sm text-gray-800 placeholder:text-gray-400 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary';

const GRID =
  'lg:grid lg:grid-cols-[minmax(0,1.1fr)_5rem_minmax(0,1.3fr)_minmax(0,1.1fr)_minmax(0,1.8fr)_5rem_5.5rem] lg:gap-x-2';

const HEADERS = ['氏名', '側', '所属・役職', '役割', '関心事', '影響度', '支持度'];

/** 狭い画面だけに出す、欄の名前つきの枠。 */
function Cell({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0', className)}>
      <span className="mb-1 block text-xs font-medium text-gray-500 lg:hidden" aria-hidden="true">
        {label}
      </span>
      {children}
    </div>
  );
}

/** 高・中・低のような区分の選択。区分に無い昔の値も、選び直すまでそのまま見せる。 */
function LevelSelect({
  label,
  value,
  levels,
  onChange,
}: {
  label: string;
  value: string;
  levels: readonly string[];
  onChange: (value: string | null) => void;
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value || null)} className={FIELD}>
      <option value="">—</option>
      {value && !levels.includes(value) && <option value={value}>{value}</option>}
      {levels.map((level) => (
        <option key={level} value={level}>
          {level}
        </option>
      ))}
    </select>
  );
}

/** 役割は、登録済みのロール名から選べて、自由にも書ける（前からある画面と同じ）。 */
function RoleInput({
  label,
  value,
  listId,
  onSave,
}: {
  label: string;
  value: string;
  listId: string;
  onSave: (value: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      aria-label={label}
      list={listId}
      value={draft ?? value}
      placeholder="例：承認者"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const next = (draft ?? value).trim();
        setDraft(null);
        if (next !== value.trim()) onSave(next);
      }}
      className={FIELD}
    />
  );
}

const NEW_PERSON = { name: '', side: 'INTERNAL' as Side, affiliation: '', role: '', interest: '', influence: '', support: '' };

function AddPersonForm({
  roleListId,
  onCreate,
  onClose,
}: {
  roleListId: string;
  onCreate: (input: StakeholderInput) => Promise<void>;
  onClose: () => void;
}) {
  const [form, setForm] = useState(NEW_PERSON);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (key: keyof typeof NEW_PERSON) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { name, side, ...rest } = form;
      const texts = Object.fromEntries(Object.entries(rest).map(([key, value]) => [key, value.trim() || null]));
      await onCreate({ name: name.trim(), side, ...texts });
      onClose();
    } catch (err) {
      setError(err instanceof Error && !(err instanceof TypeError) ? err.message : '通信できませんでした');
      setBusy(false);
    }
  };

  const text = (key: 'name' | 'affiliation' | 'role' | 'interest', label: string, example: string) => (
    <label className="block text-xs font-medium text-gray-600">
      {label}
      <input
        value={form[key]}
        onChange={set(key)}
        placeholder={example}
        autoFocus={key === 'name'}
        list={key === 'role' ? roleListId : undefined}
        className={`${FIELD} mt-1 font-normal`}
      />
    </label>
  );
  const select = (key: 'influence' | 'support', label: string, levels: readonly string[]) => (
    <label className="block text-xs font-medium text-gray-600">
      {label}
      <select value={form[key]} onChange={set(key)} className={`${FIELD} mt-1 font-normal`}>
        <option value="">—</option>
        {levels.map((level) => (
          <option key={level}>{level}</option>
        ))}
      </select>
    </label>
  );

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-3 rounded-md border border-blue-200 bg-blue-50/40 p-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {text('name', '氏名', '例：田中 花子')}
        <label className="block text-xs font-medium text-gray-600">
          側
          <select value={form.side} onChange={set('side')} className={`${FIELD} mt-1 font-normal`}>
            {SIDES.map((side) => (
              <option key={side} value={side}>
                {sideMeta[side].label}
              </option>
            ))}
          </select>
        </label>
        {text('affiliation', '所属・役職', '例：購買部 部長')}
        {text('role', '役割', '例：承認者')}
        <div className="sm:col-span-2">{text('interest', '関心事', '例：発注ミスと残業を減らしたい')}</div>
        {select('influence', '影響度', INFLUENCE_LEVELS)}
        {select('support', '支持度', SUPPORT_LEVELS)}
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={busy || !form.name.trim()}
          className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
        >
          {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          追加する
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-50"
        >
          やめる
        </button>
      </div>
    </form>
  );
}

/**
 * ステークホルダー。前からあるマスタ（ステークホルダー管理の画面と同じデータ）を、
 * ここでは主な項目だけ見せて直せるようにする。
 */
export function StakeholderSection({
  projectId,
  stakeholders,
  roleNames,
  sponsorId,
  approverId,
  loadError,
  onSelect,
  onChange,
  onCreate,
}: {
  projectId: string;
  stakeholders: Stakeholder[];
  roleNames: string[];
  sponsorId: string | null;
  approverId: string | null;
  loadError: string | null;
  onSelect: (key: 'sponsorStakeholderId' | 'approverStakeholderId', id: string | null) => void;
  onChange: (id: string, change: Partial<StakeholderInput>, options?: SaveOptions) => void;
  onCreate: (input: StakeholderInput) => Promise<void>;
}) {
  const { canEdit } = useReadOnly();
  const [showAll, setShowAll] = useState(false);
  const [adding, setAdding] = useState(false);
  const roleListId = useId();
  const shown = showAll ? stakeholders : stakeholders.slice(0, FIRST_COUNT);
  const hidden = stakeholders.length - shown.length;

  const picker = (
    key: 'sponsorStakeholderId' | 'approverStakeholderId',
    label: string,
    hint: string,
    selected: string | null,
  ) => (
    <label className="block min-w-0 text-xs font-semibold text-gray-700">
      {label}
      <span className="ml-1.5 font-normal text-gray-500" aria-hidden="true">
        {hint}
      </span>
      <select
        aria-label={label}
        value={selected ?? ''}
        onChange={(e) => onSelect(key, e.target.value || null)}
        className={`${FIELD} mt-1 font-normal`}
      >
        <option value="">まだ決まっていない</option>
        {stakeholders.map((s) => (
          <option key={s.id} value={s.id}>
            {s.affiliation ? `${s.name}（${s.affiliation}）` : s.name}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {picker('sponsorStakeholderId', 'スポンサー', '予算と後ろ盾を出す人', sponsorId)}
        {picker('approverStakeholderId', '承認者', '進めてよいと決める人', approverId)}
      </div>

      {loadError ? (
        <p className="text-sm text-red-600">{loadError}</p>
      ) : stakeholders.length === 0 ? (
        !adding && <p className="text-sm text-gray-500">まだ誰も登録されていません。</p>
      ) : (
        <div className="space-y-3 lg:space-y-2">
          <div className={`hidden ${GRID}`} aria-hidden="true">
            {HEADERS.map((header) => (
              <span key={header} className="px-0.5 text-xs font-medium text-gray-500">
                {header}
              </span>
            ))}
          </div>
          {shown.map((s) => {
            const text = (key: 'name' | 'affiliation' | 'interest', label: string, example?: string) => (
              <AutosaveText
                label={`${s.name}の${label}`}
                value={s[key] ?? ''}
                placeholder={example}
                required={key === 'name'}
                onSave={(value) => onChange(s.id, key === 'name' ? { name: value } : { [key]: value || null })}
              />
            );
            return (
              <div
                key={s.id}
                className={`grid grid-cols-2 gap-2 rounded-md border border-gray-200 p-3 lg:border-0 lg:p-0 ${GRID}`}
              >
                <Cell label="氏名">{text('name', '氏名')}</Cell>
                <Cell label="側">
                  <select
                    aria-label={`${s.name}の側`}
                    value={normalizeSide(s.side)}
                    onChange={(e) => onChange(s.id, { side: e.target.value }, { revertOnError: true })}
                    className={FIELD}
                  >
                    {SIDES.map((side) => (
                      <option key={side} value={side}>
                        {sideMeta[side].short}
                      </option>
                    ))}
                  </select>
                </Cell>
                <Cell label="所属・役職">{text('affiliation', '所属・役職', '例：購買部 部長')}</Cell>
                <Cell label="役割">
                  <RoleInput
                    label={`${s.name}の役割`}
                    value={s.role ?? ''}
                    listId={roleListId}
                    onSave={(value) => onChange(s.id, { role: value || null })}
                  />
                </Cell>
                <Cell label="関心事" className="col-span-2 lg:col-span-1">
                  {text('interest', '関心事', '例：残業を減らしたい')}
                </Cell>
                <Cell label="影響度">
                  <LevelSelect
                    label={`${s.name}の影響度`}
                    value={(s.influence ?? '').trim()}
                    levels={INFLUENCE_LEVELS}
                    onChange={(value) => onChange(s.id, { influence: value }, { revertOnError: true })}
                  />
                </Cell>
                <Cell label="支持度">
                  <LevelSelect
                    label={`${s.name}の支持度`}
                    value={(s.support ?? '').trim()}
                    levels={SUPPORT_LEVELS}
                    onChange={(value) => onChange(s.id, { support: value }, { revertOnError: true })}
                  />
                </Cell>
              </div>
            );
          })}
        </div>
      )}

      <datalist id={roleListId}>
        {roleNames.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      {adding && canEdit && (
        <AddPersonForm roleListId={roleListId} onCreate={onCreate} onClose={() => setAdding(false)} />
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {canEdit && !adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-1 rounded-md border border-dashed border-gray-300 px-2.5 py-1.5 text-xs text-gray-600 hover:border-primary hover:text-primary"
          >
            <Plus className="h-3.5 w-3.5" />
            人を追加
          </button>
        )}
        {hidden > 0 && (
          <TextToggle onToggle={() => setShowAll(true)}>{`残り ${hidden} 人を表示`}</TextToggle>
        )}
        <Link
          href={`/dashboard/projects/${projectId}/stakeholder-management`}
          className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
        >
          <ExternalLink className="h-3 w-3" />
          懸念・報告頻度・担当領域はステークホルダー管理で
        </Link>
      </div>
    </div>
  );
}
