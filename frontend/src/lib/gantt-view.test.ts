import { describe, it, expect } from 'vitest';
import type { Task } from './tasks';
import {
  DEFAULT_GANTT_VIEWS,
  buildGanttRows,
  dependencyPath,
  emptyGanttFilters,
  groupPatch,
  normalizeGanttViews,
  planRowDrop,
  timelineHeader,
  type GanttRowItem,
  type GanttView,
} from './gantt-view';

let seq = 0;
const task = (id: string, o: Partial<Task> = {}): Task => ({
  id,
  projectId: 'p',
  parentId: null,
  title: id,
  description: null,
  status: 'OPEN',
  priority: 'MEDIUM',
  assigneeName: null,
  assigneeRoleId: null,
  startDate: null,
  dueDate: null,
  progress: 0,
  estimatedHours: null,
  actualHours: null,
  milestone: null,
  category: null,
  order: seq++,
  issueNodeId: null,
  ...o,
});
const view = (o: Partial<GanttView> = {}): GanttView => ({ ...DEFAULT_GANTT_VIEWS[0], ...o });
const none = new Set<string>();
const opts = { collapsed: none, today: new Date('2027-01-10T00:00:00Z') };
/** 'g:見出し' / '  インデント付きタスク名' の並びにして読みやすく比較する。 */
const show = (rows: GanttRowItem[]) =>
  rows
    .filter((r) => r.kind !== 'add')
    .map((r) => (r.kind === 'group' ? `g:${r.label}` : `${'  '.repeat(r.depth)}${r.task.title}`));

const E1 = task('受注', { issueType: 'EPIC' });
const E2 = task('請求', { issueType: 'EPIC' });
const story = task('登録', { epicId: '受注', sprint: 'Sprint 2', issueType: 'STORY', storyPoints: 5 });
const sub = task('画面', { parentId: '登録', sprint: 'Sprint 1', status: 'CLOSED', storyPoints: 2 });
const bug = task('端数', { epicId: '請求', issueType: 'BUG', assigneeName: '田中', dueDate: '2027-01-05' });
const loose = task('雑務', { sprint: 'Sprint 10' });
const all = [E1, E2, story, sub, bug, loose];

describe('buildGanttRows', () => {
  it('グループなしは WBS の親子で並ぶ', () => {
    expect(show(buildGanttRows(all, view(), opts))).toEqual([
      '受注', '請求', '登録', '  画面', '端数', '雑務',
    ]);
  });

  it('折りたたんだ親の配下は出さない', () => {
    const rows = buildGanttRows(all, view(), { ...opts, collapsed: new Set(['登録']) });
    expect(show(rows)).not.toContain('  画面');
    expect(rows.find((r) => r.kind === 'task' && r.task.id === '登録')).toMatchObject({
      hasChildren: true,
      collapsed: true,
    });
  });

  it('エピック別：エピック自身は見出しになり、子は親のエピックを引き継ぐ', () => {
    const rows = buildGanttRows(all, view({ groupBy: 'epic' }), opts);
    expect(show(rows)).toEqual([
      'g:受注', '登録', '  画面', 'g:請求', '端数', 'g:エピック未設定', '雑務',
    ]);
    expect(rows[0]).toMatchObject({ kind: 'group', epicId: '受注', count: 2, doneCount: 1, storyPoints: 7 });
  });

  it('スプリント別：名前は数字の大小で並び、未設定（バックログ）は最後。別グループの親からは切り離す', () => {
    expect(show(buildGanttRows(all, view({ groupBy: 'sprint' }), opts))).toEqual([
      'g:Sprint 1', '画面', 'g:Sprint 2', '登録', 'g:Sprint 10', '雑務', 'g:バックログ', '端数',
    ]);
  });

  it('スプリント別：エピックはスプリントをまたぐので、バックログの項目として並べない', () => {
    const rows = buildGanttRows(all, view({ groupBy: 'sprint' }), opts);
    expect(rows.find((r) => r.kind === 'group' && r.label === 'バックログ')).toMatchObject({ count: 1 });
    // スプリントを明示したエピックは、そのスプリントに出す。
    const planned = [task('E', { issueType: 'EPIC', sprint: 'S1' })];
    expect(show(buildGanttRows(planned, view({ groupBy: 'sprint' }), opts))).toEqual(['g:S1', 'E']);
  });

  it('折りたたんだグループは見出しだけ残す', () => {
    const rows = buildGanttRows(all, view({ groupBy: 'sprint' }), {
      ...opts,
      collapsed: new Set(['group:sprint:Sprint 2']),
    });
    expect(show(rows)).not.toContain('登録');
    expect(show(rows)).toContain('g:Sprint 2');
  });

  it('絞り込み：一致したタスクの祖先は薄く残し、階層を保つ', () => {
    const rows = buildGanttRows(
      all,
      view({ filters: { ...emptyGanttFilters(), sprint: ['Sprint 1'] } }),
      opts,
    );
    expect(show(rows)).toEqual(['登録', '  画面']);
    expect(rows[0]).toMatchObject({ dimmed: true });
    expect(rows[1]).toMatchObject({ dimmed: false });
  });

  it('絞り込み：未設定・期限切れ・完了を隠す・検索を組み合わせられる', () => {
    const ids = (filters: Partial<GanttView['filters']>) =>
      show(buildGanttRows(all, view({ filters: { ...emptyGanttFilters(), ...filters } }), opts)).map(
        (s) => s.trim(),
      );
    expect(ids({ assignee: ['田中'] })).toEqual(['端数']);
    expect(ids({ sprint: ['', 'Sprint 10'], issueType: ['BUG', 'TASK'] })).toEqual(['端数', '雑務']);
    expect(ids({ overdueOnly: true })).toEqual(['端数']);
    expect(ids({ hideDone: true })).not.toContain('画面');
    expect(ids({ text: '雑' })).toEqual(['雑務']);
    expect(ids({ epic: ['受注'] })).toEqual(['受注', '登録', '画面']);
  });

  it('並べ替え：未設定は常に末尾、階層は保つ', () => {
    const t = [
      task('a', { dueDate: '2027-01-09' }),
      task('b'),
      task('c', { dueDate: '2027-01-02' }),
      task('c1', { parentId: 'c' }),
    ];
    expect(show(buildGanttRows(t, view({ sortKey: 'due' }), opts))).toEqual(['c', '  c1', 'a', 'b']);
    expect(show(buildGanttRows(t, view({ sortKey: 'due', sortDir: 'desc' }), opts))).toEqual([
      'a', 'c', '  c1', 'b',
    ]);
  });
});

describe('groupPatch（グループ内への追加・移動で入る値）', () => {
  it('グループの値がそのまま入り、未設定グループは解除になる', () => {
    expect(groupPatch('epic', 'E')).toEqual({ epicId: 'E' });
    expect(groupPatch('sprint', '')).toEqual({ sprint: null });
    expect(groupPatch('status', 'IN_PROGRESS')).toEqual({ status: 'IN_PROGRESS' });
    expect(groupPatch('area', '')).toEqual({ subProjectId: null });
    expect(groupPatch('none', '')).toEqual({});
  });
});

describe('planRowDrop（ドラッグでの並べ替え・階層変更）', () => {
  const A = task('A');
  const A1 = task('A1', { parentId: 'A', order: 0 });
  const A2 = task('A2', { parentId: 'A', order: 1 });
  const B = task('B');
  const C = task('C');
  const t = [A, A1, A2, B, C];
  const drop = (dragId: string, targetId: string, zone: 'before' | 'after' | 'inside', v = view(), tasks = t) => {
    const rows = buildGanttRows(tasks, v, opts);
    const target = rows.find((r) =>
      r.kind === 'task' ? r.task.id === targetId : r.kind === 'group' && r.label === targetId,
    )!;
    return planRowDrop(tasks, rows, v, dragId, target, zone);
  };
  /** 更新を適用した後の並び。 */
  const after = (updates: ReturnType<typeof planRowDrop>, tasks = t, v = view()) => {
    const m = new Map((updates ?? []).map((u) => [u.id, u]));
    return show(buildGanttRows(tasks.map((x) => ({ ...x, ...m.get(x.id) })), v, opts));
  };

  it('兄弟の前後へ並べ替える', () => {
    expect(after(drop('C', 'A', 'before'))).toEqual(['C', 'A', '  A1', '  A2', 'B']);
    expect(after(drop('A', 'B', 'after'))).toEqual(['B', 'A', '  A1', '  A2', 'C']);
  });

  it('行の中央へ落とすとサブタスクになり、外へ出すとルートへ戻る', () => {
    expect(after(drop('C', 'A', 'inside'))).toEqual(['A', '  A1', '  A2', '  C', 'B']);
    expect(after(drop('A1', 'B', 'after'))).toEqual(['A', '  A2', 'B', 'A1', 'C']);
  });

  it('自分自身や自分の配下へは落とせない', () => {
    expect(drop('A', 'A', 'before')).toBeNull();
    expect(drop('A', 'A1', 'inside')).toBeNull();
  });

  it('別グループへ落とすと、そのグループの値になる（一緒に表示中の子も連れていく）', () => {
    const v = view({ groupBy: 'sprint' });
    const s = [
      task('X', { sprint: 'S1' }),
      task('X1', { parentId: 'X', sprint: 'S1' }),
      task('Y', { sprint: 'S2' }),
    ];
    const updates = drop('X', 'S2', 'inside', v, s)!;
    expect(updates).toEqual([
      { id: 'X', sprint: 'S2' },
      { id: 'X1', sprint: 'S2' },
    ]);
    expect(after(updates, s, v)).toEqual(['g:S2', 'X', '  X1', 'Y']);
    expect(after(drop('Y', 'X', 'before', v, s), s, v)).toEqual(['g:S1', 'Y', 'X', '  X1']);
  });

  it('手動以外の並べ替え中は順番を変えず、グループと親だけ変える', () => {
    const v = view({ sortKey: 'title' });
    expect(drop('C', 'A', 'before', v)).toBeNull();
    expect(drop('C', 'A', 'inside', v)).toMatchObject([{ id: 'C', parentId: 'A' }]);
  });
});

describe('normalizeGanttViews（保存済みビューの読み込み）', () => {
  it('壊れた値は既定のビューに戻し、足りない項目は補う', () => {
    expect(normalizeGanttViews(null).views).toHaveLength(DEFAULT_GANTT_VIEWS.length);
    expect(normalizeGanttViews({ views: [1, { id: 'x' }] }).views).toHaveLength(
      DEFAULT_GANTT_VIEWS.length,
    );
    const r = normalizeGanttViews({
      activeId: 'x',
      views: [{ id: 'x', name: '自分用', groupBy: 'epic', zoom: '???', columns: ['status', 'zzz'] }],
    });
    expect(r.activeId).toBe('x');
    expect(r.views[0]).toMatchObject({ name: '自分用', groupBy: 'epic', zoom: 'day', columns: ['status'] });
    expect(r.views[0].filters).toEqual(emptyGanttFilters());
  });
});

describe('timelineHeader', () => {
  const start = new Date('2027-01-29T00:00:00Z'); // 金曜
  it('日表示は月と日、週表示は月曜始まりの週で区切る', () => {
    const d = timelineHeader(start, 5, 'day');
    expect(d.top.map((s) => [s.label, s.days])).toEqual([['2027年1月', 3], ['2027年2月', 2]]);
    expect(d.bottom.map((s) => s.label)).toEqual(['29', '30', '31', '1', '2']);
    const w = timelineHeader(start, 12, 'week');
    expect(w.bottom.map((s) => [s.label, s.offset, s.days])).toEqual([['', 0, 3], ['2/1', 3, 7], ['2/8', 10, 2]]);
  });
  it('四半期表示は年と月で区切る', () => {
    const q = timelineHeader(new Date('2026-12-01T00:00:00Z'), 62, 'quarter');
    expect(q.top.map((s) => s.label)).toEqual(['2026年', '2027年']);
    expect(q.bottom.map((s) => s.label)).toEqual(['12月', '1月']);
  });
});

describe('dependencyPath', () => {
  it('後続が右にあれば折れ線 1 回、左や重なりなら行の間を回り込む', () => {
    expect(
      dependencyPath({ x: 10, y: 18, side: 'right' }, { x: 60, y: 54, side: 'left' }, 36),
    ).toBe('M10,18 H18 V54 H60');
    expect(
      dependencyPath({ x: 50, y: 18, side: 'right' }, { x: 40, y: 54, side: 'left' }, 36),
    ).toBe('M50,18 H58 V36 H32 V54 H40');
  });
  it('同じ側どうし（SS / FF）は外側を回る', () => {
    expect(
      dependencyPath({ x: 50, y: 18, side: 'left' }, { x: 40, y: 54, side: 'left' }, 36),
    ).toBe('M50,18 H32 V54 H40');
    expect(
      dependencyPath({ x: 50, y: 18, side: 'right' }, { x: 90, y: 54, side: 'right' }, 36),
    ).toBe('M50,18 H98 V54 H90');
  });
});
