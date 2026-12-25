'use client';

import { useState, type ReactNode } from 'react';
import {
  ArrowUpDown,
  ChevronDown,
  Columns3,
  Filter,
  Maximize2,
  Minimize2,
  Plus,
  Rows3,
  Search,
  Settings2,
  X,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import {
  GANTT_COLUMNS,
  GANTT_GROUPS,
  GANTT_SORTS,
  GANTT_ZOOMS,
  countGanttFilters,
  emptyGanttFilters,
  type GanttFilters,
  type GanttGroupBy,
  type GanttSortKey,
  type GanttView,
  type GanttViewState,
} from '@/lib/gantt-view';
import { TASK_ISSUE_TYPES, taskIssueTypeLabels, type TaskIssueType } from '@/lib/tasks';
import { PICKER_FIELDS, type PickerField, type TaskFieldOptions } from './fields';

const BUTTON =
  'flex h-7 items-center gap-1 rounded border border-gray-200 bg-white px-2 text-xs text-gray-700 hover:bg-gray-50';
const MENU = 'max-h-[70vh] overflow-y-auto bg-white';

/** メニューを開いたまま、続けて切り替えられるようにする。 */
const keepOpen = (e: Event) => e.preventDefault();

export function GanttToolbar({
  state,
  view,
  options,
  canEdit,
  fullscreen,
  hasBaseline,
  onUpdate,
  onPatch,
  onCreate,
  onSetBaseline,
  onToggleFullscreen,
}: {
  state: GanttViewState;
  view: GanttView;
  options: TaskFieldOptions;
  canEdit: boolean;
  fullscreen: boolean;
  hasBaseline: boolean;
  onUpdate: (change: (prev: GanttViewState) => GanttViewState) => void;
  onPatch: (patch: Partial<GanttView>) => void;
  onCreate: (type: TaskIssueType) => void;
  onSetBaseline: (clear: boolean) => void;
  onToggleFullscreen: () => void;
}) {
  const [renaming, setRenaming] = useState<string | null>(null);
  const filterCount = countGanttFilters(view.filters);
  const setFilters = (patch: Partial<GanttFilters>) =>
    onPatch({ filters: { ...view.filters, ...patch } });

  const addView = () => {
    const id = `v${Date.now().toString(36)}`;
    onUpdate((prev) => ({
      activeId: id,
      views: [...prev.views, { ...view, id, name: '新しいビュー' }],
    }));
    setRenaming(id);
  };
  const removeView = () =>
    onUpdate((prev) => {
      const views = prev.views.filter((v) => v.id !== view.id);
      return { activeId: views[0].id, views };
    });
  const rename = (id: string, name: string) => {
    setRenaming(null);
    if (!name.trim()) return;
    onUpdate((prev) => ({
      ...prev,
      views: prev.views.map((v) => (v.id === id ? { ...v, name: name.trim() } : v)),
    }));
  };

  return (
    <div className="shrink-0 border-b border-gray-200 bg-white">
      {/* ビューの切り替え */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-gray-100 px-3 pt-1.5">
        {state.views.map((v) => {
          const active = v.id === view.id;
          if (renaming === v.id) {
            return (
              <input
                key={v.id}
                autoFocus
                defaultValue={v.name}
                aria-label="ビューの名前"
                onFocus={(e) => e.currentTarget.select()}
                onBlur={(e) => rename(v.id, e.target.value)}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return;
                  if (e.key === 'Enter') e.currentTarget.blur();
                  if (e.key === 'Escape') setRenaming(null);
                }}
                className="mb-1 w-32 rounded border border-blue-400 px-2 py-1 text-xs focus:outline-none"
              />
            );
          }
          return (
            <span key={v.id} className={cn('flex shrink-0 items-center border-b-2', active ? 'border-blue-600' : 'border-transparent')}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onUpdate((prev) => ({ ...prev, activeId: v.id }))}
                onDoubleClick={() => setRenaming(v.id)}
                className={cn('px-2 py-1.5 text-xs', active ? 'font-semibold text-gray-900' : 'text-gray-500 hover:text-gray-800')}
              >
                {v.name}
              </button>
              {active && (
                <DropdownMenu>
                  <DropdownMenuTrigger aria-label={`${v.name}のビュー設定`} className="rounded p-0.5 text-gray-400 hover:bg-gray-100">
                    <ChevronDown className="h-3 w-3" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className={MENU}>
                    {/* メニューが閉じてフォーカスを戻した後に、名前の入力欄を出す。 */}
                    <DropdownMenuItem onSelect={() => setTimeout(() => setRenaming(v.id), 0)}>名前を変更</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setTimeout(addView, 0)}>複製</DropdownMenuItem>
                    <DropdownMenuItem disabled={state.views.length < 2} onSelect={removeView} className="text-red-600">
                      削除
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </span>
          );
        })}
        <button
          type="button"
          onClick={addView}
          title="今の設定をもとに、新しいビューを追加"
          aria-label="ビューを追加"
          className="ml-1 rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* 絞り込み・グループ・並べ替え・表示 */}
      <div className="flex flex-wrap items-center gap-1.5 px-3 py-1.5">
        <label className="relative">
          <Search className="pointer-events-none absolute left-2 top-1.5 h-3.5 w-3.5 text-gray-400" />
          <input
            value={view.filters.text}
            onChange={(e) => setFilters({ text: e.target.value })}
            placeholder="検索"
            aria-label="タスクを検索"
            className="h-7 w-36 rounded border border-gray-200 pl-7 pr-2 text-xs focus:border-blue-400 focus:outline-none"
          />
        </label>

        <Menu icon={<Filter className="h-3.5 w-3.5" />} label="絞り込み" badge={filterCount || undefined}>
          {(Object.keys(PICKER_FIELDS) as PickerField[]).map((field) => (
            <FilterSub
              key={field}
              field={field}
              selected={view.filters[field] as string[]}
              options={options}
              onChange={(values) => setFilters({ [field]: values })}
            />
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuCheckboxItem
            checked={view.filters.overdueOnly}
            onSelect={keepOpen}
            onCheckedChange={(c) => setFilters({ overdueOnly: !!c })}
          >
            期限切れだけ
          </DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem
            checked={view.filters.hideDone}
            onSelect={keepOpen}
            onCheckedChange={(c) => setFilters({ hideDone: !!c })}
          >
            完了を隠す
          </DropdownMenuCheckboxItem>
        </Menu>
        {filterCount > 0 && (
          <button
            type="button"
            onClick={() => onPatch({ filters: emptyGanttFilters() })}
            className="flex h-7 items-center gap-0.5 rounded px-1.5 text-xs text-gray-500 hover:bg-gray-100"
          >
            <X className="h-3 w-3" />
            解除
          </button>
        )}

        <Menu icon={<Rows3 className="h-3.5 w-3.5" />} label="グループ" value={view.groupBy === 'none' ? undefined : GANTT_GROUPS.find((g) => g[0] === view.groupBy)![1]}>
          <DropdownMenuRadioGroup value={view.groupBy} onValueChange={(v) => onPatch({ groupBy: v as GanttGroupBy })}>
            {GANTT_GROUPS.map(([key, label]) => (
              <DropdownMenuRadioItem key={key} value={key}>
                {label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </Menu>

        <Menu icon={<ArrowUpDown className="h-3.5 w-3.5" />} label="並べ替え" value={view.sortKey === 'manual' ? undefined : GANTT_SORTS.find((s) => s[0] === view.sortKey)![1]}>
          <DropdownMenuRadioGroup value={view.sortKey} onValueChange={(v) => onPatch({ sortKey: v as GanttSortKey })}>
            {GANTT_SORTS.map(([key, label]) => (
              <DropdownMenuRadioItem key={key} value={key}>
                {label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          {view.sortKey !== 'manual' && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem
                checked={view.sortDir === 'desc'}
                onSelect={keepOpen}
                onCheckedChange={(c) => onPatch({ sortDir: c ? 'desc' : 'asc' })}
              >
                降順
              </DropdownMenuCheckboxItem>
            </>
          )}
        </Menu>

        <Menu icon={<Columns3 className="h-3.5 w-3.5" />} label="列">
          {GANTT_COLUMNS.map((c) => (
            <DropdownMenuCheckboxItem
              key={c.key}
              checked={view.columns.includes(c.key)}
              onSelect={keepOpen}
              onCheckedChange={(on) =>
                onPatch({
                  columns: GANTT_COLUMNS.map((x) => x.key).filter((k) =>
                    k === c.key ? !!on : view.columns.includes(k),
                  ),
                })
              }
            >
              {c.label}
            </DropdownMenuCheckboxItem>
          ))}
        </Menu>

        <Menu icon={<Settings2 className="h-3.5 w-3.5" />} label="日程">
          {(
            [
              ['showDependencies', '依存の矢印'],
              ['showCritical', 'クリティカルパス（遅れると全体が遅れる作業）'],
              ['showBaseline', 'ベースライン（計画時の日程）'],
              ['autoShift', '日程が重なった後続を自動でずらす'],
            ] as const
          ).map(([key, label]) => (
            <DropdownMenuCheckboxItem
              key={key}
              checked={view[key]}
              onSelect={keepOpen}
              onCheckedChange={(on) => onPatch({ [key]: !!on })}
            >
              {label}
            </DropdownMenuCheckboxItem>
          ))}
          {canEdit && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => onSetBaseline(false)}>
                {hasBaseline ? '今の日程でベースラインを更新' : '今の日程をベースラインに記録'}
              </DropdownMenuItem>
              {hasBaseline && (
                <DropdownMenuItem onSelect={() => onSetBaseline(true)} className="text-red-600">
                  ベースラインを消去
                </DropdownMenuItem>
              )}
            </>
          )}
        </Menu>

        <div className="ml-auto flex items-center gap-1.5">
          <div className="flex items-center rounded border border-gray-200 p-0.5" role="group" aria-label="時間軸の粒度">
            {GANTT_ZOOMS.map((z) => (
              <button
                key={z.key}
                type="button"
                aria-pressed={view.zoom === z.key}
                onClick={() => onPatch({ zoom: z.key })}
                className={cn(
                  'rounded px-2 py-0.5 text-xs',
                  view.zoom === z.key ? 'bg-gray-800 text-white' : 'text-gray-600 hover:bg-gray-100',
                )}
              >
                {z.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-pressed={fullscreen}
            title={fullscreen ? '全画面を解除（Esc）' : '全画面表示'}
            className={BUTTON}
          >
            {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            {fullscreen ? '縮小' : '全画面'}
          </button>
          {canEdit && (
            <DropdownMenu>
              <DropdownMenuTrigger className="flex h-7 items-center gap-1 rounded bg-blue-600 px-2.5 text-xs font-medium text-white hover:bg-blue-700">
                <Plus className="h-3.5 w-3.5" />
                新規
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className={MENU}>
                {TASK_ISSUE_TYPES.map((t) => (
                  <DropdownMenuItem key={t} onSelect={() => onCreate(t)}>
                    {taskIssueTypeLabels[t].label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </div>
  );
}

function Menu({
  icon,
  label,
  value,
  badge,
  children,
}: {
  icon: ReactNode;
  label: string;
  value?: string;
  badge?: number;
  children: ReactNode;
}) {
  const on = !!value || !!badge;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={cn(BUTTON, on && 'border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100')}>
        {icon}
        {label}
        {value && <span className="font-medium">: {value}</span>}
        {badge && <span className="rounded-full bg-blue-600 px-1.5 text-[10px] text-white">{badge}</span>}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className={MENU}>
        <DropdownMenuLabel className="text-xs text-gray-500">{label}</DropdownMenuLabel>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** 項目ごとの絞り込み（複数選択）。 */
function FilterSub({
  field,
  selected,
  options,
  onChange,
}: {
  field: PickerField;
  selected: string[];
  options: TaskFieldOptions;
  onChange: (values: string[]) => void;
}) {
  const def = PICKER_FIELDS[field];
  const list = [
    ...def.options(options),
    ...(def.clearLabel ? [{ value: '', label: def.clearLabel }] : []),
  ];
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        {def.label}
        {selected.length > 0 && <span className="ml-2 text-xs text-blue-600">{selected.length}</span>}
      </DropdownMenuSubTrigger>
      <DropdownMenuPortal>
        <DropdownMenuSubContent className={MENU}>
          {list.map((o) => (
            <DropdownMenuCheckboxItem
              key={o.value}
              checked={selected.includes(o.value)}
              onSelect={keepOpen}
              onCheckedChange={(on) =>
                onChange(on ? [...selected, o.value] : selected.filter((v) => v !== o.value))
              }
            >
              {o.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuSubContent>
      </DropdownMenuPortal>
    </DropdownMenuSub>
  );
}
