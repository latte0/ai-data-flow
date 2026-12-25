// ガント（表＋タイムライン）のビュー定義と、行の組み立て・並べ替えの純粋関数。
//
// ビュー = グループ化・絞り込み・並べ替え・表示する列・時間軸の粒度をまとめたもの。
// ユーザー単位で保存する（UserSetting.settings の `ganttViews:<projectId>`）。

import { addDays, parseDay } from './gantt';
import { isDone, ownSpan, type Span } from './schedule';
import {
  TASK_ISSUE_TYPES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  buildTaskTree,
  collectDescendantIds,
  flattenTaskTree,
  taskIssueTypeLabels,
  taskIssueTypeOf,
  taskPriorityLabels,
  taskStatusLabels,
  type Task,
  type TaskBulkUpdate,
  type TaskIssueType,
  type TaskPriority,
  type TaskStatus,
  type TaskTreeNode,
} from './tasks';

// ---------------------------------------------------------------------------
// ビュー
// ---------------------------------------------------------------------------

export const GANTT_GROUPS = [
  ['none', 'なし（WBS）'],
  ['epic', 'エピック'],
  ['sprint', 'スプリント'],
  ['status', 'ステータス'],
  ['assignee', '担当者'],
  ['issueType', '種別'],
  ['priority', '優先度'],
  ['milestone', 'マイルストーン'],
  ['area', '領域'],
] as const;
export type GanttGroupBy = (typeof GANTT_GROUPS)[number][0];

export const GANTT_SORTS = [
  ['manual', '手動（WBS 順）'],
  ['start', '開始日'],
  ['due', '期限'],
  ['priority', '優先度'],
  ['status', 'ステータス'],
  ['assignee', '担当者'],
  ['storyPoints', 'ストーリーポイント'],
  ['title', 'タイトル'],
] as const;
export type GanttSortKey = (typeof GANTT_SORTS)[number][0];

export const GANTT_COLUMNS = [
  { key: 'status', label: 'ステータス', width: 84 },
  { key: 'issueType', label: '種別', width: 88 },
  { key: 'assignee', label: '担当者', width: 112 },
  { key: 'epic', label: 'エピック', width: 132 },
  { key: 'sprint', label: 'スプリント', width: 96 },
  { key: 'storyPoints', label: 'SP', width: 48 },
  { key: 'priority', label: '優先度', width: 60 },
  { key: 'start', label: '開始日', width: 116 },
  { key: 'due', label: '期限', width: 116 },
  { key: 'progress', label: '進捗', width: 76 },
  { key: 'milestone', label: 'マイルストーン', width: 120 },
  { key: 'area', label: '領域', width: 104 },
  { key: 'float', label: '余裕', width: 60 },
] as const;
export type GanttColumnKey = (typeof GANTT_COLUMNS)[number]['key'];

export const GANTT_ZOOMS = [
  { key: 'day', label: '日', pxPerDay: 34 },
  { key: 'week', label: '週', pxPerDay: 14 },
  { key: 'month', label: '月', pxPerDay: 5 },
  { key: 'quarter', label: '四半期', pxPerDay: 2 },
] as const;
export type GanttZoom = (typeof GANTT_ZOOMS)[number]['key'];

/** 複数選択の絞り込み。空配列は「絞り込まない」、'' は「未設定」を表す。 */
export interface GanttFilters {
  text: string;
  status: TaskStatus[];
  issueType: TaskIssueType[];
  priority: TaskPriority[];
  assignee: string[];
  epic: string[];
  sprint: string[];
  milestone: string[];
  area: string[];
  hideDone: boolean;
  overdueOnly: boolean;
}

export const emptyGanttFilters = (): GanttFilters => ({
  text: '',
  status: [],
  issueType: [],
  priority: [],
  assignee: [],
  epic: [],
  sprint: [],
  milestone: [],
  area: [],
  hideDone: false,
  overdueOnly: false,
});

export function countGanttFilters(f: GanttFilters): number {
  return Object.values(f).filter((v) => (Array.isArray(v) ? v.length > 0 : !!v)).length;
}

export interface GanttView {
  id: string;
  name: string;
  groupBy: GanttGroupBy;
  sortKey: GanttSortKey;
  sortDir: 'asc' | 'desc';
  filters: GanttFilters;
  columns: GanttColumnKey[];
  zoom: GanttZoom;
  showDependencies: boolean;
  showCritical: boolean;
  showBaseline: boolean;
  /** 日程を動かしたとき、重なった後続を自動で後ろへずらす。 */
  autoShift: boolean;
}

const baseView: Omit<GanttView, 'id' | 'name'> = {
  groupBy: 'none',
  sortKey: 'manual',
  sortDir: 'asc',
  filters: emptyGanttFilters(),
  columns: ['status', 'assignee'],
  zoom: 'day',
  showDependencies: true,
  showCritical: false,
  showBaseline: true,
  autoShift: true,
};

export const DEFAULT_GANTT_VIEWS: GanttView[] = [
  { ...baseView, id: 'wbs', name: 'WBS' },
  { ...baseView, id: 'epic', name: 'エピック別', groupBy: 'epic', columns: ['status', 'sprint', 'storyPoints'] },
  { ...baseView, id: 'sprint', name: 'スプリント別', groupBy: 'sprint', columns: ['status', 'assignee', 'storyPoints'] },
  { ...baseView, id: 'assignee', name: '担当者別', groupBy: 'assignee', columns: ['status', 'due'] },
];

export interface GanttViewState {
  activeId: string;
  views: GanttView[];
}

/** 保存済みの値を読み込む。壊れた値は捨て、足りない項目は既定値で補う。 */
export function normalizeGanttViews(raw: unknown): GanttViewState {
  const src = (raw ?? {}) as { activeId?: unknown; views?: unknown };
  const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
    allowed.includes(value as T) ? (value as T) : fallback;
  const bool = (value: unknown, fallback: boolean) =>
    typeof value === 'boolean' ? value : fallback;

  const views: GanttView[] = [];
  for (const item of Array.isArray(src.views) ? src.views : []) {
    const v = (item ?? {}) as Record<string, unknown>;
    if (typeof v.id !== 'string' || typeof v.name !== 'string') continue;
    const filters = emptyGanttFilters();
    const savedFilters = (v.filters ?? {}) as Record<string, unknown>;
    for (const key of Object.keys(filters) as (keyof GanttFilters)[]) {
      const saved = savedFilters[key];
      const sameShape = Array.isArray(filters[key])
        ? Array.isArray(saved) && saved.every((x) => typeof x === 'string')
        : typeof saved === typeof filters[key];
      if (sameShape) (filters as unknown as Record<string, unknown>)[key] = saved;
    }
    const columnKeys = GANTT_COLUMNS.map((c) => c.key);
    views.push({
      id: v.id,
      name: v.name,
      groupBy: pick(v.groupBy, GANTT_GROUPS.map((g) => g[0]), 'none'),
      sortKey: pick(v.sortKey, GANTT_SORTS.map((s) => s[0]), 'manual'),
      sortDir: pick(v.sortDir, ['asc', 'desc'] as const, 'asc'),
      filters,
      columns: Array.isArray(v.columns)
        ? columnKeys.filter((k) => (v.columns as unknown[]).includes(k))
        : baseView.columns,
      zoom: pick(v.zoom, GANTT_ZOOMS.map((z) => z.key), 'day'),
      showDependencies: bool(v.showDependencies, true),
      showCritical: bool(v.showCritical, false),
      showBaseline: bool(v.showBaseline, true),
      autoShift: bool(v.autoShift, true),
    });
  }
  const result = views.length > 0 ? views : DEFAULT_GANTT_VIEWS;
  const activeId = result.some((v) => v.id === src.activeId)
    ? (src.activeId as string)
    : result[0].id;
  return { activeId, views: result };
}

// ---------------------------------------------------------------------------
// 行の組み立て
// ---------------------------------------------------------------------------

export type GanttRowItem =
  | {
      kind: 'group';
      id: string;
      groupKey: string;
      label: string;
      count: number;
      doneCount: number;
      storyPoints: number;
      /** 配下のタスクが占める期間（見出し行の帯に使う）。 */
      span: Span | null;
      collapsed: boolean;
      /** エピック別のときの、見出しになっているエピック。 */
      epicId?: string;
    }
  | {
      kind: 'task';
      id: string;
      groupKey: string;
      task: TaskTreeNode;
      depth: number;
      /** この行の並びでの親（グループに分かれて表示中は null になりうる）。 */
      displayParentId: string | null;
      hasChildren: boolean;
      collapsed: boolean;
      /** 絞り込みには一致しないが、一致した子の親として残している行。 */
      dimmed: boolean;
    }
  | { kind: 'add'; id: string; groupKey: string };

export interface BuildRowsOptions {
  /** 折りたたみ中のタスク id と、グループ見出しの行 id。 */
  collapsed: Set<string>;
  today: Date;
  areaNames?: Map<string, string>;
}

/** 各タスクの所属エピック。自分に無ければ親をたどり、親がエピックならそれに属する。 */
export function resolveEpics(tasks: Task[]): Map<string, string | null> {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const isEpic = (id: string | null | undefined) =>
    !!id && byId.has(id) && taskIssueTypeOf(byId.get(id)!) === 'EPIC';
  return new Map(
    tasks.map((t) => {
      const seen = new Set<string>();
      for (
        let cur: Task | undefined = t;
        cur && !seen.has(cur.id);
        cur = byId.get(cur.parentId ?? '')
      ) {
        seen.add(cur.id);
        if (isEpic(cur.epicId)) return [t.id, cur.epicId!];
        if (isEpic(cur.parentId)) return [t.id, cur.parentId];
      }
      return [t.id, null];
    }),
  );
}

const isOverdue = (t: Task, today: Date): boolean => {
  const due = parseDay(t.dueDate);
  return !!due && due < today && !isDone(t);
};

function matcher(filters: GanttFilters, epicOf: Map<string, string | null>, today: Date) {
  const q = filters.text.trim().toLowerCase();
  const oneOf = (allowed: string[], value: string | null | undefined) =>
    allowed.length === 0 || allowed.includes(value ?? '');
  return (t: Task): boolean =>
    oneOf(filters.status, t.status) &&
    oneOf(filters.issueType, taskIssueTypeOf(t)) &&
    oneOf(filters.priority, t.priority) &&
    oneOf(filters.assignee, t.assigneeName) &&
    // エピックで絞ったときは、そのエピック自身も残す。
    (oneOf(filters.epic, epicOf.get(t.id)) || filters.epic.includes(t.id)) &&
    oneOf(filters.sprint, t.sprint) &&
    oneOf(filters.milestone, t.milestone) &&
    oneOf(filters.area, t.subProjectId) &&
    (!filters.hideDone || !isDone(t)) &&
    (!filters.overdueOnly || isOverdue(t, today)) &&
    (!q || `${t.title} ${t.description ?? ''} ${t.assigneeName ?? ''}`.toLowerCase().includes(q));
}

function comparator(key: GanttSortKey, dir: 'asc' | 'desc') {
  const value = (t: Task): string | number | null => {
    switch (key) {
      case 'start':
        return t.startDate;
      case 'due':
        return t.dueDate;
      case 'priority':
        return TASK_PRIORITIES.indexOf(t.priority);
      case 'status':
        return TASK_STATUSES.indexOf(t.status);
      case 'assignee':
        return t.assigneeName || null;
      case 'storyPoints':
        return t.storyPoints ?? null;
      default:
        return t.title;
    }
  };
  const sign = dir === 'asc' ? 1 : -1;
  return (a: Task, b: Task): number => {
    const x = value(a);
    const y = value(b);
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    return typeof x === 'number'
      ? sign * (x - (y as number))
      : sign * x.localeCompare(y as string, 'ja', { numeric: true });
  };
}

function groupKeyOf(t: Task, groupBy: GanttGroupBy, epicOf: Map<string, string | null>): string {
  switch (groupBy) {
    case 'epic':
      return epicOf.get(t.id) ?? '';
    case 'sprint':
      return t.sprint ?? '';
    case 'status':
      return t.status;
    case 'assignee':
      return t.assigneeName ?? '';
    case 'issueType':
      return taskIssueTypeOf(t);
    case 'priority':
      return t.priority;
    case 'milestone':
      return t.milestone ?? '';
    case 'area':
      return t.subProjectId ?? '';
    default:
      return '';
  }
}

/** グループへ追加・移動したときにタスクへ入れる値。 */
export function groupPatch(groupBy: GanttGroupBy, key: string): Omit<TaskBulkUpdate, 'id'> {
  switch (groupBy) {
    case 'epic':
      return { epicId: key || null };
    case 'sprint':
      return { sprint: key || null };
    case 'status':
      return { status: key as TaskStatus };
    case 'assignee':
      return { assigneeName: key || null };
    case 'issueType':
      return { issueType: key as TaskIssueType };
    case 'priority':
      return { priority: key as TaskPriority };
    case 'milestone':
      return { milestone: key || null };
    case 'area':
      return { subProjectId: key || null };
    default:
      return {};
  }
}

const UNSET_LABEL: Partial<Record<GanttGroupBy, string>> = {
  epic: 'エピック未設定',
  sprint: 'バックログ',
  assignee: '担当者未設定',
  milestone: 'マイルストーンなし',
  area: '領域未設定',
};

export function buildGanttRows(
  tasks: Task[],
  view: GanttView,
  options: BuildRowsOptions,
): GanttRowItem[] {
  const { collapsed, today } = options;
  const { groupBy } = view;
  const epicOf = resolveEpics(tasks);
  const tree = buildTaskTree(tasks);
  const ordered = flattenTaskTree(tree);
  const nodeById = new Map(ordered.map((n) => [n.id, n]));
  // buildTaskTree が親子として認めた関係だけを使う（循環や、消えた親を指すデータはルート扱い）。
  const parentOf = new Map<string, string | null>(ordered.map((n) => [n.id, null]));
  for (const n of ordered) for (const c of n.children) parentOf.set(c.id, n.id);

  const filtering = countGanttFilters(view.filters) > 0;
  const matches = matcher(view.filters, epicOf, today);
  const matched = new Set(ordered.filter(matches).map((n) => n.id));

  const compare = view.sortKey === 'manual' ? null : comparator(view.sortKey, view.sortDir);
  const sorted = (nodes: TaskTreeNode[]) => (compare ? [...nodes].sort(compare) : nodes);

  const rowsOf = (members: TaskTreeNode[], groupKey: string): GanttRowItem[] => {
    const inGroup = new Set(members.map((n) => n.id));
    // 一致したタスクと、（同じグループにいる）その祖先を残す。
    const keep = new Set<string>();
    for (const n of members) {
      if (!matched.has(n.id)) continue;
      for (
        let id: string | null = n.id;
        id && inGroup.has(id) && !keep.has(id);
        id = parentOf.get(id) ?? null
      ) {
        keep.add(id);
      }
    }
    const out: GanttRowItem[] = [];
    const walk = (nodes: TaskTreeNode[], depth: number, displayParentId: string | null) => {
      for (const n of sorted(nodes)) {
        if (!keep.has(n.id)) continue;
        const kids = n.children.filter((c) => keep.has(c.id));
        const isCollapsed = collapsed.has(n.id);
        out.push({
          kind: 'task',
          id: n.id,
          groupKey,
          task: n,
          depth,
          displayParentId,
          hasChildren: kids.length > 0,
          collapsed: isCollapsed,
          dimmed: !matched.has(n.id),
        });
        if (!isCollapsed) walk(kids, depth + 1, n.id);
      }
    };
    walk(
      members.filter((n) => !inGroup.has(parentOf.get(n.id) ?? '')),
      0,
      null,
    );
    return out;
  };

  if (groupBy === 'none') {
    return [...rowsOf(ordered, ''), { kind: 'add', id: 'add:', groupKey: '' }];
  }

  // エピック別では、エピック自身は行ではなく見出しになる。スプリント別では、スプリントを
  // またぐ入れ物であるエピックを、未着手の項目（バックログ）として並べない。
  const members = new Map<string, TaskTreeNode[]>();
  const epics = ordered.filter((n) => taskIssueTypeOf(n) === 'EPIC');
  for (const n of ordered) {
    const key = groupKeyOf(n, groupBy, epicOf);
    const isEpic = taskIssueTypeOf(n) === 'EPIC';
    if (isEpic && (groupBy === 'epic' || (groupBy === 'sprint' && !key))) continue;
    const list = members.get(key);
    if (list) list.push(n);
    else members.set(key, [n]);
  }

  // 候補が決まっている項目は定義順、自由入力の項目は名前順（数字は大小で比較）。未設定は最後。
  const keys: string[] =
    groupBy === 'epic'
      ? epics.map((e) => e.id)
      : groupBy === 'status'
        ? [...TASK_STATUSES]
        : groupBy === 'priority'
          ? [...TASK_PRIORITIES]
          : groupBy === 'issueType'
            ? TASK_ISSUE_TYPES.filter((k) => members.has(k))
            : Array.from(members.keys())
                .filter(Boolean)
                .sort((a, b) =>
                  labelOf(a).localeCompare(labelOf(b), 'ja', { numeric: true }),
                );
  if (members.has('') || keys.length === 0) keys.push('');

  function labelOf(key: string): string {
    if (!key) return UNSET_LABEL[groupBy] ?? '未設定';
    switch (groupBy) {
      case 'epic':
        return nodeById.get(key)?.title ?? key;
      case 'status':
        return taskStatusLabels[key as TaskStatus]?.label ?? key;
      case 'priority':
        return `優先度: ${taskPriorityLabels[key as TaskPriority]?.label ?? key}`;
      case 'issueType':
        return taskIssueTypeLabels[key as TaskIssueType]?.label ?? key;
      case 'area':
        return options.areaNames?.get(key) ?? key;
      default:
        return key;
    }
  }

  const out: GanttRowItem[] = [];
  for (const key of keys) {
    const list = members.get(key) ?? [];
    const visible = list.filter((n) => matched.has(n.id));
    if (filtering && visible.length === 0) continue;
    const id = `group:${groupBy}:${key}`;
    const isCollapsed = collapsed.has(id);
    out.push({
      kind: 'group',
      id,
      groupKey: key,
      label: labelOf(key),
      count: visible.length,
      doneCount: visible.filter(isDone).length,
      storyPoints: visible.reduce((sum, n) => sum + (n.storyPoints ?? 0), 0),
      span: unionSpan(visible),
      collapsed: isCollapsed,
      ...(groupBy === 'epic' && key ? { epicId: key } : {}),
    });
    if (isCollapsed) continue;
    out.push(...rowsOf(list, key), { kind: 'add', id: `add:${key}`, groupKey: key });
  }
  return out;
}

export function unionSpan(tasks: Task[]): Span | null {
  const spans = tasks.map(ownSpan).filter((s): s is Span => !!s);
  if (spans.length === 0) return null;
  return {
    start: new Date(Math.min(...spans.map((s) => s.start.getTime()))),
    end: new Date(Math.max(...spans.map((s) => s.end.getTime()))),
  };
}

// ---------------------------------------------------------------------------
// 行のドラッグ
// ---------------------------------------------------------------------------

export type RowDropZone = 'before' | 'after' | 'inside';

/**
 * 行をドロップしたときの更新内容。何も変わらない・落とせない場所なら null。
 *
 * - 見出し行へ: そのグループの値にする（一緒に表示中の配下も連れていく）
 * - タスクの中央へ: サブタスクにする
 * - タスクの前後へ: その位置へ並べ替える（手動並べ替えのときだけ順番を変える）
 */
export function planRowDrop(
  tasks: Task[],
  rows: GanttRowItem[],
  view: GanttView,
  dragId: string,
  target: GanttRowItem,
  zone: RowDropZone,
): TaskBulkUpdate[] | null {
  const dragged = rows.find(
    (r): r is Extract<GanttRowItem, { kind: 'task' }> => r.kind === 'task' && r.id === dragId,
  );
  if (!dragged) return null;
  const descendants = collectDescendantIds(tasks, dragId);
  if (target.kind === 'task' && (target.id === dragId || descendants.has(target.id))) return null;

  const updates = new Map<string, TaskBulkUpdate>();
  const patch = (id: string, props: Omit<TaskBulkUpdate, 'id'>) =>
    updates.set(id, { ...(updates.get(id) ?? { id }), ...props });

  if (target.groupKey !== dragged.groupKey) {
    const props = groupPatch(view.groupBy, target.groupKey);
    patch(dragId, props);
    for (const r of rows) {
      if (r.kind === 'task' && r.groupKey === dragged.groupKey && descendants.has(r.id)) {
        patch(r.id, props);
      }
    }
  }

  if (target.kind === 'task') {
    const current = dragged.task.parentId;
    const parentId =
      zone === 'inside'
        ? target.id
        : (target.displayParentId ??
          // 別グループの親から切り離して表示中の行は、見えていない親子関係を変えない。
          (dragged.displayParentId === null ? current : null));
    if (parentId !== current) patch(dragId, { parentId });

    const siblings = flattenTaskTree(buildTaskTree(tasks)).filter(
      (t) => t.id !== dragId && (t.parentId ?? null) === parentId,
    );
    if (zone === 'inside') {
      const last = siblings[siblings.length - 1];
      if (last && parentId !== current) patch(dragId, { order: last.order + 1 });
    } else if (view.sortKey === 'manual') {
      const siblingIds = new Set(siblings.map((s) => s.id));
      const from = rows.indexOf(target) + (zone === 'after' ? 1 : 0);
      const next = rows
        .slice(from)
        .find((r) => r.kind === 'task' && r.groupKey === target.groupKey && siblingIds.has(r.id));
      // 落とした位置より下に兄弟がいれば、その手前。いなければ、対象の直後か末尾。
      let index = next ? siblings.findIndex((s) => s.id === next.id) : siblings.length;
      if (!next && siblingIds.has(target.id)) {
        index = siblings.findIndex((s) => s.id === target.id) + 1;
      }
      const sequence = siblings.map((s) => ({ id: s.id, order: s.order }));
      sequence.splice(index, 0, { id: dragId, order: dragged.task.order });
      sequence.forEach((s, i) => {
        if (s.order !== i) patch(s.id, { order: i });
      });
    }
  }
  return updates.size > 0 ? Array.from(updates.values()) : null;
}

// ---------------------------------------------------------------------------
// 時間軸・矢印
// ---------------------------------------------------------------------------

export interface HeaderSegment {
  /** 開始日からの日数。 */
  offset: number;
  days: number;
  label: string;
  date: Date;
}

/** 上段（月または年）と下段（日・週・月）の見出し。 */
export function timelineHeader(
  rangeStart: Date,
  totalDays: number,
  zoom: GanttZoom,
): { top: HeaderSegment[]; bottom: HeaderSegment[] } {
  const split = (isBoundary: (d: Date) => boolean, label: (d: Date, partial: boolean) => string) => {
    const out: HeaderSegment[] = [];
    for (let i = 0; i < totalDays; i++) {
      const date = addDays(rangeStart, i);
      if (i === 0 || isBoundary(date)) {
        out.push({ offset: i, days: 0, label: label(date, i === 0 && !isBoundary(date)), date });
      }
      out[out.length - 1].days += 1;
    }
    return out;
  };
  const monthStart = (d: Date) => d.getUTCDate() === 1;
  const month = (d: Date) => `${d.getUTCMonth() + 1}月`;

  if (zoom === 'quarter') {
    return {
      top: split((d) => monthStart(d) && d.getUTCMonth() === 0, (d) => `${d.getUTCFullYear()}年`),
      bottom: split(monthStart, month),
    };
  }
  const top = split(monthStart, (d) => `${d.getUTCFullYear()}年${month(d)}`);
  if (zoom === 'day') return { top, bottom: split(() => true, (d) => String(d.getUTCDate())) };
  return {
    top,
    bottom: split(
      (d) => d.getUTCDay() === 1,
      (d, partial) =>
        partial ? '' : zoom === 'week' ? `${d.getUTCMonth() + 1}/${d.getUTCDate()}` : String(d.getUTCDate()),
    ),
  };
}

export interface PathAnchor {
  x: number;
  y: number;
  side: 'left' | 'right';
}

/** 依存の矢印。バーの外へ少し出てから、縦横の線だけでつなぐ。 */
export function dependencyPath(from: PathAnchor, to: PathAnchor, rowHeight: number): string {
  const GAP = 8;
  const out = from.side === 'right' ? from.x + GAP : from.x - GAP;
  const into = to.side === 'right' ? to.x + GAP : to.x - GAP;
  const start = `M${from.x},${from.y}`;
  if (from.side === to.side) {
    const x = from.side === 'right' ? Math.max(out, into) : Math.min(out, into);
    return `${start} H${x} V${to.y} H${to.x}`;
  }
  const direct = from.side === 'right' ? out <= into : out >= into;
  if (direct) return `${start} H${out} V${to.y} H${to.x}`;
  const midY = from.y + (to.y >= from.y ? 1 : -1) * (rowHeight / 2);
  return `${start} H${out} V${midY} H${into} V${to.y} H${to.x}`;
}
