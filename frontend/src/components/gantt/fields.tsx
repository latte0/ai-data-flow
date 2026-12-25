'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { UserAvatar } from '@/components/ui/user-avatar';
import {
  TASK_ISSUE_TYPES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  taskIssueTypeLabels,
  taskIssueTypeOf,
  taskPriorityLabels,
  taskStatusLabels,
  type Task,
  type TaskInput,
  type TaskIssueType,
  type TaskPriority,
  type TaskStatus,
} from '@/lib/tasks';
import { PropertyPicker, type PickerOption } from './PropertyPicker';

/** タスクの変更内容（省略した項目は変更しない）。 */
export type TaskPatch = Partial<TaskInput>;

/** 選択肢の一覧（プロジェクト内で使われている値から作る）。 */
export interface TaskFieldOptions {
  epics: PickerOption[];
  sprints: PickerOption[];
  assignees: PickerOption[];
  milestones: PickerOption[];
  areas: PickerOption[];
  avatarFor: (name: string | null | undefined) => string | null;
}

export type PickerField =
  | 'status'
  | 'issueType'
  | 'priority'
  | 'assignee'
  | 'epic'
  | 'sprint'
  | 'milestone'
  | 'area';

const STATUS_OPTIONS = TASK_STATUSES.map((s) => ({
  value: s,
  label: taskStatusLabels[s].label,
  color: taskStatusLabels[s].color,
}));
const TYPE_OPTIONS = TASK_ISSUE_TYPES.map((t) => ({
  value: t,
  label: taskIssueTypeLabels[t].label,
  color: taskIssueTypeLabels[t].color,
}));
const PRIORITY_OPTIONS = TASK_PRIORITIES.map((p) => ({
  value: p,
  label: taskPriorityLabels[p].label,
  color: taskPriorityLabels[p].color,
}));

interface FieldDef {
  label: string;
  options: (o: TaskFieldOptions) => PickerOption[];
  value: (t: Task) => string;
  patch: (value: string) => TaskPatch;
  clearLabel?: string;
  creatable?: boolean;
}

/** 選んで決めるプロパティの定義。表のセル・詳細パネル・一括編集で共通に使う。 */
export const PICKER_FIELDS: Record<PickerField, FieldDef> = {
  status: {
    label: 'ステータス',
    options: () => STATUS_OPTIONS,
    value: (t) => t.status,
    patch: (v) => ({ status: v as TaskStatus }),
  },
  issueType: {
    label: '種別',
    options: () => TYPE_OPTIONS,
    value: (t) => taskIssueTypeOf(t),
    // エピックは他のエピックに属せない。
    patch: (v) => ({ issueType: v as TaskIssueType, ...(v === 'EPIC' ? { epicId: null } : {}) }),
  },
  priority: {
    label: '優先度',
    options: () => PRIORITY_OPTIONS,
    value: (t) => t.priority,
    patch: (v) => ({ priority: v as TaskPriority }),
  },
  assignee: {
    label: '担当者',
    options: (o) => o.assignees,
    value: (t) => t.assigneeName ?? '',
    patch: (v) => ({ assigneeName: v || null }),
    clearLabel: '未設定',
    creatable: true,
  },
  epic: {
    label: 'エピック',
    options: (o) => o.epics,
    value: (t) => t.epicId ?? '',
    patch: (v) => ({ epicId: v || null }),
    clearLabel: 'エピックなし',
  },
  sprint: {
    label: 'スプリント',
    options: (o) => o.sprints,
    value: (t) => t.sprint ?? '',
    patch: (v) => ({ sprint: v || null }),
    clearLabel: 'バックログ（未設定）',
    creatable: true,
  },
  milestone: {
    label: 'マイルストーン',
    options: (o) => o.milestones,
    value: (t) => t.milestone ?? '',
    patch: (v) => ({ milestone: v || null }),
    clearLabel: 'なし',
    creatable: true,
  },
  area: {
    label: '領域',
    options: (o) => o.areas,
    value: (t) => t.subProjectId ?? '',
    patch: (v) => ({ subProjectId: v || null }),
    clearLabel: '未設定',
  },
};

/** 選んで決めるプロパティ 1 つ分（現在値の表示＋クリックで変更）。 */
export function PickerCell({
  field,
  task,
  options,
  disabled,
  onPatch,
  className,
}: {
  field: PickerField;
  task: Task;
  options: TaskFieldOptions;
  disabled: boolean;
  onPatch: (patch: TaskPatch) => void;
  className?: string;
}) {
  const def = PICKER_FIELDS[field];
  const list = def.options(options);
  const value = def.value(task);
  const current = list.find((o) => o.value === value);
  const locked = disabled || (field === 'epic' && task.issueType === 'EPIC');
  return (
    <PropertyPicker
      label={`${task.title}の${def.label}`}
      value={value}
      options={field === 'epic' ? list.filter((o) => o.value !== task.id) : list}
      onChange={(v) => onPatch(def.patch(v))}
      disabled={locked}
      clearLabel={def.clearLabel}
      creatable={def.creatable}
      className={className}
    >
      {field === 'assignee' && value ? (
        <>
          <UserAvatar name={value} avatarUrl={options.avatarFor(value)} size={18} />
          <span className="ml-1.5 truncate text-xs text-gray-700">{value}</span>
        </>
      ) : current?.color ? (
        <span className={`truncate rounded border px-1.5 py-px text-[11px] ${current.color}`}>
          {current.label}
        </span>
      ) : (
        <span className="truncate text-xs text-gray-700">{current?.label ?? value}</span>
      )}
    </PropertyPicker>
  );
}

/**
 * 日付欄。キーボードで年を打っている途中の値（0002 年など）を保存しないよう、
 * 入力が落ち着いてから、または欄を離れたときに確定する。
 */
export function DateField({
  value,
  onCommit,
  disabled,
  label,
  className,
}: {
  value: string | null;
  onCommit: (value: string | null) => void;
  disabled: boolean;
  label: string;
  className?: string;
}) {
  const saved = value?.slice(0, 10) ?? '';
  const [draft, setDraft] = useState(saved);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => setDraft(saved), [saved]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const commit = (next: string) => {
    clearTimeout(timer.current);
    if (next === saved || (next && Number(next.slice(0, 4)) < 1990)) return;
    onCommit(next || null);
  };
  return (
    <input
      type="date"
      aria-label={label}
      disabled={disabled}
      value={draft}
      onChange={(e) => {
        const next = e.target.value;
        setDraft(next);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => commit(next), 700);
      }}
      onBlur={() => commit(draft)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit(draft);
      }}
      className={cn(
        'w-full bg-transparent text-xs tabular-nums focus:outline-none',
        draft ? 'text-gray-700' : 'text-gray-300',
        className,
      )}
    />
  );
}

/** 数値欄。Enter か、欄を離れたときに確定する。空にすると null（`required` なら元へ戻す）。 */
export function NumberField({
  value,
  onCommit,
  disabled,
  label,
  min = 0,
  max = Infinity,
  step = 1,
  required = false,
  className,
}: {
  value: number | null;
  onCommit: (value: number | null) => void;
  disabled: boolean;
  label: string;
  min?: number;
  max?: number;
  step?: number;
  required?: boolean;
  className?: string;
}) {
  const saved = value === null ? '' : String(value);
  const [draft, setDraft] = useState(saved);
  useEffect(() => setDraft(saved), [saved]);
  const commit = () => {
    if (draft === saved) return;
    const n = Number(draft);
    if ((draft === '' && required) || Number.isNaN(n)) {
      setDraft(saved);
      return;
    }
    onCommit(draft === '' ? null : Math.max(min, Math.min(max, n)));
  };
  return (
    <input
      type="number"
      aria-label={label}
      disabled={disabled}
      min={min}
      max={max === Infinity ? undefined : max}
      step={step}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
      className={cn('w-full bg-transparent text-xs tabular-nums text-gray-700 focus:outline-none', className)}
    />
  );
}
