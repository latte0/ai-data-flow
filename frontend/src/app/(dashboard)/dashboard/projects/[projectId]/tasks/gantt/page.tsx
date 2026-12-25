'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { GanttChartSquare, ListTodo, Loader2, Network } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { HelpTooltip } from '@/components/ui/help-tooltip';
import { HowToPanel } from '@/components/ui/how-to-panel';
import { ManualButton } from '@/components/ui/manual-dialog';
import { PageHeader } from '@/components/ui/page-header';
import { ToastAction } from '@/components/ui/toast';
import { toast } from '@/components/ui/use-toast';
import { useReadOnly } from '@/components/read-only-context';
import { GanttBoard } from '@/components/gantt/GanttBoard';
import { GanttSelectionBar } from '@/components/gantt/GanttSelectionBar';
import { GanttTaskPanel } from '@/components/gantt/GanttTaskPanel';
import { GanttToolbar } from '@/components/gantt/GanttToolbar';
import {
  PICKER_FIELDS,
  type PickerField,
  type TaskFieldOptions,
  type TaskPatch,
} from '@/components/gantt/fields';
import { useGanttViews } from '@/components/gantt/use-gantt-views';
import { authApi } from '@/lib/api';
import { daysBetween } from '@/lib/gantt';
import {
  buildGanttRows,
  groupPatch,
  planRowDrop,
  type GanttRowItem,
  type GanttSortKey,
  type RowDropZone,
} from '@/lib/gantt-view';
import { subProjectApi, type SubProjectMaster } from '@/lib/masters';
import {
  analyzeSchedule,
  earnedValue,
  isDone,
  moveTask,
  ownSpan,
  rollupProgress,
  type Span,
  withRolledUpDates,
} from '@/lib/schedule';
import { listStakeholders, type Stakeholder } from '@/lib/stakeholders';
import {
  buildTaskTree,
  collectDescendantIds,
  computeWbsNumbers,
  taskIssueTypeLabels,
  taskIssueTypeOf,
  tasksApi,
  type IssueNodeRef,
  type Task,
  type TaskBulkUpdate,
  type TaskDependency,
  type TaskIssueType,
} from '@/lib/tasks';

type Update = { id: string } & TaskPatch;

/** 一括更新 API で変えられる項目。これ以外（名前・説明・工数など）は 1 件ずつの更新 API で送る。 */
const BULK_KEYS = new Set([
  'id', 'parentId', 'status', 'priority', 'issueType', 'epicId', 'storyPoints', 'sprint',
  'assigneeName', 'assigneeRoleId', 'subProjectId', 'startDate', 'dueDate', 'progress',
  'milestone', 'category', 'order',
]);

const names = (values: Array<string | null | undefined>) =>
  Array.from(new Set(values.filter((v): v is string => !!v)))
    .sort((a, b) => a.localeCompare(b, 'ja', { numeric: true }))
    .map((v) => ({ value: v, label: v }));

const errorText = (err: unknown) => (err instanceof Error ? err.message : '時間をおいて試してください');

function localToday(): Date {
  const d = new Date();
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
}

export default function GanttPage() {
  const projectId = useParams().projectId as string;
  const { canEdit } = useReadOnly();
  const { state: viewState, active: view, update: updateViews, patchView } = useGanttViews(projectId);

  const [tasks, setTasksState] = useState<Task[]>([]);
  const [dependencies, setDependencies] = useState<TaskDependency[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [issueNodes, setIssueNodes] = useState<IssueNodeRef[]>([]);
  const [subProjects, setSubProjects] = useState<SubProjectMaster[]>([]);
  const [stakeholders, setStakeholders] = useState<Stakeholder[]>([]);
  const [me, setMe] = useState<{ name: string | null; avatarUrl: string | null } | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [newTaskId, setNewTaskId] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const today = useMemo(localToday, []);

  // 連続した操作でも直前の内容を基準にできるよう、最新のタスクを ref でも持つ。
  const latest = useRef<Task[]>([]);
  const setTasks = useCallback((next: Task[]) => {
    latest.current = next;
    setTasksState(next);
  }, []);

  // ---------------------------------------------------------------------
  // 取得
  // ---------------------------------------------------------------------
  const fetchAll = useCallback(async () => {
    const data = await tasksApi.list(projectId);
    setTasks(data.tasks ?? []);
    setDependencies(data.dependencies ?? []);
  }, [projectId, setTasks]);

  const load = useCallback(() => {
    setLoadError(false);
    fetchAll()
      .catch((err) => {
        console.error('Failed to fetch tasks:', err);
        setLoadError(true);
      })
      .finally(() => setLoading(false));
  }, [fetchAll]);
  useEffect(load, [load]);

  useEffect(() => {
    tasksApi.listIssueNodes(projectId).then(setIssueNodes).catch(() => setIssueNodes([]));
    subProjectApi.list(projectId).then(setSubProjects).catch(() => setSubProjects([]));
    listStakeholders(projectId).then(setStakeholders).catch(() => setStakeholders([]));
  }, [projectId]);
  useEffect(() => {
    authApi
      .me()
      .then((u) => setMe({ name: u?.name ?? null, avatarUrl: u?.avatarUrl ?? null }))
      .catch(() => setMe(null));
  }, []);

  // 折りたたみはこのブラウザに覚えておく。
  const collapseKey = `gantt-wbs-collapsed:${projectId}`;
  useEffect(() => {
    try {
      setCollapsed(new Set(JSON.parse(localStorage.getItem(collapseKey) ?? '[]') as string[]));
    } catch {
      // 読めなければ、すべて展開した状態で始める。
    }
  }, [collapseKey]);
  const toggleRow = (id: string) => {
    const next = new Set(collapsed);
    if (!next.delete(id)) next.add(id);
    setCollapsed(next);
    try {
      localStorage.setItem(collapseKey, JSON.stringify(Array.from(next)));
    } catch {
      // 保存できなくても、表示は切り替わる。
    }
  };

  // ---------------------------------------------------------------------
  // 保存（画面へ先に反映し、順番に送る。失敗したらサーバーの内容へ戻す）
  // ---------------------------------------------------------------------
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const waiting = useRef(0);
  const history = useRef<{ updates: Update[] }[]>([]);
  /** 「元に戻す」付きの通知を閉じる。次の操作の後に残っていると、別の操作を戻してしまう。 */
  const closeUndoToast = useRef<() => void>(() => undefined);

  /**
   * 通信を 1 つずつ順に実行する。戻り値のタスク一覧は、後続の操作が無いときだけ反映する。
   * 反映する一覧が無いときは null を返す（void を許すと、API の応答がそのまま一覧として入りうる）。
   */
  const enqueue = useCallback(
    (job: () => Promise<Task[] | null>, failure: string) => {
      waiting.current += 1;
      const run = queue.current.then(async () => {
        try {
          const saved = await job();
          waiting.current -= 1;
          if (saved && waiting.current === 0) setTasks(saved);
        } catch (err) {
          waiting.current -= 1;
          toast({ title: failure, description: errorText(err), variant: 'destructive' });
          await fetchAll().catch(() => undefined);
          throw err;
        }
      });
      queue.current = run.catch(() => undefined);
      return run;
    },
    [fetchAll, setTasks],
  );

  const applyUpdates = useCallback(
    (updates: Update[], options: { undo?: boolean } = {}) => {
      if (!canEdit) return;
      const byId = new Map(latest.current.map((t) => [t.id, t]));
      const changed: Update[] = [];
      const before: Update[] = [];
      for (const { id, ...props } of updates) {
        const task = byId.get(id) as unknown as Record<string, unknown> | undefined;
        if (!task) continue;
        const keys = Object.entries(props)
          .filter(([key, value]) => (task[key] ?? null) !== (value ?? null))
          .map(([key]) => key);
        if (keys.length === 0) continue;
        const pick = (from: Record<string, unknown>) =>
          ({ id, ...Object.fromEntries(keys.map((k) => [k, from[k] ?? null])) }) as Update;
        changed.push(pick(props as Record<string, unknown>));
        before.push(pick(task));
      }
      if (changed.length === 0) return;
      closeUndoToast.current();
      const entry = { updates: before };
      if (!options.undo) history.current = [...history.current.slice(-49), entry];
      const prior = latest.current;

      const patches = new Map(changed.map((u) => [u.id, u]));
      setTasks(latest.current.map((t) => ({ ...t, ...patches.get(t.id) }) as Task));
      enqueue(async () => {
        let saved: Task[];
        if (changed.every((u) => Object.keys(u).every((k) => BULK_KEYS.has(k)))) {
          saved = (await tasksApi.bulkUpdate(projectId, changed as TaskBulkUpdate[])).tasks;
        } else {
          for (const { id, ...props } of changed) await tasksApi.update(id, props);
          saved = (await tasksApi.list(projectId)).tasks;
        }
        entry.updates = withRolledUpDates(before, prior, saved) as Update[];
        return saved;
      }, '変更を保存できませんでした').catch(() => {
        history.current = history.current.filter((h) => h !== entry);
      });
    },
    [canEdit, enqueue, projectId, setTasks],
  );

  // 保存中なら終わるのを待つ（ロールアップで変わった日程は、保存の結果を見て記録しているため）。
  const undo = useCallback(() => {
    void queue.current.then(() => {
      const last = history.current.pop();
      if (last) applyUpdates(last.updates, { undo: true });
    });
  }, [applyUpdates]);

  // ---------------------------------------------------------------------
  // 計算
  // ---------------------------------------------------------------------
  const areaNames = useMemo(() => new Map(subProjects.map((s) => [s.id, s.name])), [subProjects]);
  const rows = useMemo(
    () => buildGanttRows(tasks, view, { collapsed, today, areaNames }),
    [tasks, view, collapsed, today, areaNames],
  );
  const analysis = useMemo(() => analyzeSchedule(tasks, dependencies), [tasks, dependencies]);
  const progress = useMemo(() => rollupProgress(tasks), [tasks]);
  const wbs = useMemo(() => computeWbsNumbers(buildTaskTree(tasks)), [tasks]);

  const options = useMemo<TaskFieldOptions>(
    () => ({
      epics: tasks
        .filter((t) => taskIssueTypeOf(t) === 'EPIC')
        .map((t) => ({ value: t.id, label: t.title })),
      sprints: names(tasks.map((t) => t.sprint)),
      assignees: names([...stakeholders.map((s) => s.name), ...tasks.map((t) => t.assigneeName)]),
      milestones: names(tasks.map((t) => t.milestone)),
      areas: subProjects.map((s) => ({ value: s.id, label: s.name })),
      avatarFor: (name) => (me?.name && name === me.name ? me.avatarUrl : null),
    }),
    [tasks, stakeholders, subProjects, me],
  );

  // ---------------------------------------------------------------------
  // 操作
  // ---------------------------------------------------------------------
  const reschedule = (taskId: string, span: Span, deps = dependencies, cascade = view.autoShift) => {
    const changes = moveTask(latest.current, deps, taskId, span, { cascade });
    applyUpdates(changes);
    const own = collectDescendantIds(latest.current, taskId).add(taskId);
    const pushed = changes.filter((c) => !own.has(c.id)).length;
    if (pushed > 0) {
      closeUndoToast.current = toast({
        title: `後続の ${pushed} 件も後ろへずらしました`,
        action: (
          <ToastAction altText="元に戻す" onClick={undo}>
            元に戻す
          </ToastAction>
        ),
      }).dismiss;
    }
  };

  const saveDependency = (successorId: string, predecessorId: string, dep?: TaskDependency) => {
    if (!canEdit) return;
    if (dep) setDependencies((prev) => prev.map((d) => (d.id === dep.id ? dep : d)));
    enqueue(async () => {
      const saved = await tasksApi.addDep(
        successorId,
        predecessorId,
        dep && { type: dep.type ?? 'FS', lagDays: dep.lagDays ?? 0 },
      );
      const data = await tasksApi.list(projectId);
      setDependencies(data.dependencies);
      // 日程が合わない依存を張ったら、後続をずらすかどうかを選んでもらう。
      const shortage = analyzeSchedule(data.tasks, data.dependencies).violations.get(saved.id);
      const predecessor = data.tasks.find((t) => t.id === predecessorId);
      const span = predecessor && ownSpan(predecessor);
      if (shortage && span) {
        toast({
          title: `後続の日程が ${shortage} 日早すぎます`,
          action: (
            <ToastAction
              altText="後続をずらす"
              onClick={() => reschedule(predecessorId, span, data.dependencies, true)}
            >
              後続をずらす
            </ToastAction>
          ),
        });
      }
      return data.tasks;
    }, '依存を保存できませんでした').catch(() => undefined);
  };
  const connect = (predecessorId: string, successorId: string) => {
    if (dependencies.some((d) => d.predecessorId === predecessorId && d.successorId === successorId)) return;
    saveDependency(successorId, predecessorId);
  };
  const removeDependency = (dep: TaskDependency) => {
    if (!canEdit) return;
    setDependencies((prev) => prev.filter((d) => d.id !== dep.id));
    enqueue(async () => {
      await tasksApi.removeDep(dep.id);
      return null;
    }, '依存を削除できませんでした').catch(() => undefined);
  };

  const createTask = async (input: TaskPatch & { title: string }): Promise<string | undefined> => {
    if (!canEdit) return undefined;
    let id: string | undefined;
    await enqueue(async () => {
      id = (await tasksApi.create(projectId, input)).id;
      return (await tasksApi.list(projectId)).tasks;
    }, 'タスクを追加できませんでした');
    return id;
  };
  /** 1 つの値で絞り込み中なら、その値を入れて作る（追加した直後に見えなくならないように）。 */
  const filterDefaults = (): TaskPatch =>
    (Object.keys(PICKER_FIELDS) as PickerField[]).reduce<TaskPatch>((acc, field) => {
      const selected = view.filters[field] as string[];
      return selected.length === 1 ? { ...acc, ...PICKER_FIELDS[field].patch(selected[0]) } : acc;
    }, {});
  const createInGroup = async (groupKey: string, title: string, issueType: TaskIssueType) => {
    await createTask({
      ...filterDefaults(),
      ...groupPatch(view.groupBy, groupKey),
      title,
      issueType,
      ...(issueType === 'EPIC' ? { epicId: null } : {}),
    });
  };
  const createAndOpen = async (input: TaskPatch & { title: string }) => {
    try {
      const id = await createTask(input);
      if (!id) return;
      setNewTaskId(id);
      setOpenTaskId(id);
    } catch {
      // 失敗の内容は enqueue が知らせている。
    }
  };
  const createChild = (parentId: string) => {
    const parent = latest.current.find((t) => t.id === parentId);
    if (!parent) return;
    const inEpic = taskIssueTypeOf(parent) === 'EPIC';
    if (collapsed.has(parentId)) toggleRow(parentId);
    void createAndOpen({
      title: inEpic ? '無題のストーリー' : '無題のサブタスク',
      issueType: inEpic ? 'STORY' : 'SUBTASK',
      parentId,
      epicId: inEpic ? parentId : (parent.epicId ?? null),
      sprint: parent.sprint ?? null,
      subProjectId: parent.subProjectId ?? null,
    });
  };

  const removeTasks = (ids: string[], message: string) => {
    if (!canEdit || !window.confirm(message)) return;
    // 親を消すと配下も消えるので、選ばれた中でいちばん上のタスクだけを消す。
    const covered = new Set(ids.flatMap((id) => Array.from(collectDescendantIds(latest.current, id))));
    setSelection(new Set());
    setOpenTaskId(null);
    enqueue(async () => {
      for (const id of ids.filter((x) => !covered.has(x))) await tasksApi.delete(id);
      await fetchAll();
      return null;
    }, '削除できませんでした').catch(() => undefined);
  };

  const setBaseline = (clear: boolean) => {
    const message = clear
      ? 'ベースライン（計画時の日程）を消去しますか？'
      : '今の日程を、計画（ベースライン）として記録しますか？\n以後、ここからのずれがガントに表示されます。';
    if (!window.confirm(message)) return;
    enqueue(async () => {
      await tasksApi.setBaseline(projectId, clear ? { clear: true } : {});
      return (await tasksApi.list(projectId)).tasks;
    }, 'ベースラインを保存できませんでした').catch(() => undefined);
  };

  const generateFromTree = async (treeId: string, treeTitle: string) => {
    if (!window.confirm(`「${treeTitle}」の打ち手・行動ノードからタスクを生成します。よろしいですか？`)) return;
    setGenerating(true);
    try {
      const res = await tasksApi.generateFromIssueTree(projectId, treeId);
      await fetchAll();
      toast({
        title: `タスクを ${res.created} 件生成しました`,
        description: res.skipped ? `タスク化済みの ${res.skipped} 件は飛ばしました` : undefined,
      });
    } catch (err) {
      toast({ title: '生成できませんでした', description: errorText(err), variant: 'destructive' });
    } finally {
      setGenerating(false);
    }
  };

  // Ctrl / ⌘ + Z で元に戻す。Esc は詳細パネル → 全画面の順に閉じる。
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = !!target?.closest('input:not([type=checkbox]):not([type=range]), textarea, select, [contenteditable=true]');
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !typing) {
        e.preventDefault();
        undo();
      }
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (typing) target!.blur();
      else if (openTaskId) setOpenTaskId(null);
      else setFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, openTaskId]);

  // ---------------------------------------------------------------------
  // 描画
  // ---------------------------------------------------------------------
  const issueTrees = useMemo(
    () => Array.from(new Map(issueNodes.map((n) => [n.treeId, n.treeTitle])).entries()),
    [issueNodes],
  );
  const openTask = tasks.find((t) => t.id === openTaskId);

  if (loading) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={
          <span className="flex items-center gap-2">
            <GanttChartSquare className="h-5 w-5 text-blue-600" />
            WBS / ガントチャート
          </span>
        }
        description="表とタイムラインで計画を編集します。変更はその場で保存されます。"
        help="左の表の値はクリックでその場で変更でき、バーはドラッグで日程を動かせます。エピック別・スプリント別などのビューを切り替えたり、絞り込み・グループ・列を変えて自分用のビューを追加したりできます（ビューは自分だけに保存されます）。"
        backHref={`/dashboard/projects/${projectId}/tasks`}
        backLabel="タスク管理に戻る"
        actions={
          <>
            <HowToPanel
              steps={[
                '表のセル（ステータス・担当者・エピック・スプリントなど）はクリックでその場で変更できます。',
                'バーをドラッグすると日程が動き、両端をつかむと期間が伸び縮みします。バー下の丸で進捗を変えられます。',
                '日程の無いタスクは、行のタイムラインをクリック（ドラッグ）すると日程が入ります。',
                'バー右の丸を別のタスクへドラッグすると依存（矢印）ができます。矢印をクリックすると、種類・ラグの変更や削除ができます。',
                '行の左のつまみをドラッグすると、並べ替え・サブタスク化・別グループへの移動ができます。',
                '行のチェックで複数選択し、ステータスやスプリントをまとめて変更できます。',
                '間違えたら Ctrl / ⌘ + Z で元に戻せます（追加・削除・依存の変更は対象外）。',
              ]}
            />
            <ManualButton feature="tasks-gantt" />
            {canEdit && issueTrees.length > 0 && (
              <div className="flex items-center gap-1">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="gap-1.5" disabled={generating}>
                      {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Network className="h-4 w-4" />}
                      イシューツリーから生成
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="max-h-72 w-64 overflow-y-auto bg-white">
                    {issueTrees.map(([id, title]) => (
                      <DropdownMenuItem key={id} onSelect={() => void generateFromTree(id, title)}>
                        <span className="truncate">{title}</span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <HelpTooltip text="課題 / 調査 / 打ち手ツリーの「打ち手・行動ノード」を、タスクとして一括生成します。ノードは各タスクの『論点』に紐づき、ツリーの親子関係も引き継がれます。日程は空のままなので、あとから入れてください。タスク化済みのノードは飛ばすので、何度押しても重複しません。" />
              </div>
            )}
            <Link href={`/dashboard/projects/${projectId}/tasks`}>
              <Button variant="outline" className="gap-1.5">
                <ListTodo className="h-4 w-4" />
                タスク一覧
              </Button>
            </Link>
          </>
        }
      />

      {loadError ? (
        <Card className="flex flex-col items-center gap-3 border-gray-200 bg-white py-16">
          <p className="text-sm text-gray-600">タスクを読み込めませんでした</p>
          <Button variant="outline" onClick={load}>
            再読み込み
          </Button>
        </Card>
      ) : (
        <Card
          className={
            fullscreen
              ? 'fixed inset-0 z-50 !m-0 flex flex-col overflow-hidden rounded-none border-0 bg-white'
              : 'relative flex h-[calc(100vh-190px)] min-h-[480px] flex-col overflow-hidden border-gray-200 bg-white'
          }
        >
          <GanttToolbar
            state={viewState}
            view={view}
            options={options}
            canEdit={canEdit}
            fullscreen={fullscreen}
            hasBaseline={tasks.some((t) => t.baselineStartDate || t.baselineDueDate)}
            onUpdate={updateViews}
            onPatch={patchView}
            onCreate={(type) =>
              void createAndOpen({
                ...filterDefaults(),
                title: `無題の${taskIssueTypeLabels[type].label}`,
                issueType: type,
                ...(type === 'EPIC' ? { epicId: null } : {}),
              })
            }
            onSetBaseline={setBaseline}
            onToggleFullscreen={() => setFullscreen((v) => !v)}
          />
          <Summary
            tasks={tasks}
            violations={analysis.violations.size}
            projectEnd={analysis.projectEnd}
            today={today}
            onShowOverdue={() => patchView({ filters: { ...view.filters, overdueOnly: true } })}
          />
          <GanttBoard
            tasks={tasks}
            dependencies={dependencies}
            rows={rows}
            view={view}
            analysis={analysis}
            progress={progress}
            wbs={wbs}
            today={today}
            canEdit={canEdit}
            options={options}
            selection={selection}
            openTaskId={openTaskId}
            onSelectionChange={setSelection}
            onToggle={toggleRow}
            onOpen={(id) => {
              setNewTaskId(null);
              setOpenTaskId(id);
            }}
            onSort={(key: GanttSortKey) =>
              patchView(
                view.sortKey !== key
                  ? { sortKey: key, sortDir: 'asc' }
                  : view.sortDir === 'asc'
                    ? { sortDir: 'desc' }
                    : { sortKey: 'manual', sortDir: 'asc' },
              )
            }
            onPatch={(id, patch) => applyUpdates([{ id, ...patch }])}
            onSchedule={reschedule}
            onConnect={connect}
            onUpdateDependency={(dep) => saveDependency(dep.successorId, dep.predecessorId, dep)}
            onRemoveDependency={removeDependency}
            onDropRow={(id: string, target: GanttRowItem, zone: RowDropZone) =>
              applyUpdates(planRowDrop(latest.current, rows, view, id, target, zone) ?? [])
            }
            onCreate={createInGroup}
            onCreateChild={createChild}
          />
          {selection.size > 0 && canEdit && (
            <GanttSelectionBar
              count={selection.size}
              options={options}
              onApply={(field, patch) =>
                applyUpdates(
                  tasks
                    // エピックは他のエピックに属せないので、エピックの割り当てからは外す。
                    .filter((t) => selection.has(t.id) && !(field === 'epic' && taskIssueTypeOf(t) === 'EPIC'))
                    .map((t) => ({ id: t.id, ...patch })),
                )
              }
              onDelete={() =>
                removeTasks(
                  Array.from(selection),
                  `選択した ${selection.size} 件のタスクを削除しますか？\nサブタスクも一緒に削除されます。`,
                )
              }
              onClear={() => setSelection(new Set())}
            />
          )}
        </Card>
      )}

      {openTask && (
        <GanttTaskPanel
          task={openTask}
          tasks={tasks}
          dependencies={dependencies}
          analysis={analysis}
          progress={progress}
          projectId={projectId}
          options={options}
          issueNodes={issueNodes}
          canEdit={canEdit}
          isNew={newTaskId === openTask.id}
          onPatch={(id, patch) => applyUpdates([{ id, ...patch }])}
          onSchedule={reschedule}
          onConnect={connect}
          onUpdateDependency={(dep) => saveDependency(dep.successorId, dep.predecessorId, dep)}
          onRemoveDependency={removeDependency}
          onCreateChild={createChild}
          onDelete={(t) =>
            removeTasks([t.id], `「${t.title}」を削除しますか？\nサブタスクも一緒に削除されます。`)
          }
          onOpen={(id) => {
            setNewTaskId(null);
            setOpenTaskId(id);
          }}
          onClose={() => setOpenTaskId(null)}
        />
      )}
    </div>
  );
}

/** 計画全体の状況（進捗・遅れ・終了見込み・EVM）。 */
function Summary({
  tasks,
  violations,
  projectEnd,
  today,
  onShowOverdue,
}: {
  tasks: Task[];
  violations: number;
  projectEnd: Date | null;
  today: Date;
  onShowOverdue: () => void;
}) {
  const stats = useMemo(() => {
    const ids = new Set(tasks.map((t) => t.id));
    const root = { ...tasks[0], id: ' root', parentId: null, epicId: null };
    const all = tasks.map((t) => (t.parentId && ids.has(t.parentId) ? t : { ...t, parentId: root.id }));
    const baselineEnd = tasks
      .map((t) => t.baselineDueDate)
      .filter((d): d is string => !!d)
      .sort()
      .pop();
    return {
      progress: tasks.length ? (rollupProgress([root, ...all]).get(root.id) ?? 0) : 0,
      overdue: tasks.filter((t) => {
        const span = ownSpan(t);
        return !isDone(t) && !!t.dueDate && !!span && span.end < today;
      }).length,
      slip: baselineEnd && projectEnd ? daysBetween(new Date(baselineEnd), projectEnd) : null,
      evm: earnedValue(tasks, today),
    };
  }, [tasks, projectEnd, today]);
  if (tasks.length === 0) return null;
  const { evm } = stats;

  return (
    <dl className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-1 border-b border-gray-200 px-3 py-1.5 text-xs text-gray-600">
      <Stat label="進捗" value={`${stats.progress}%`} />
      {projectEnd && (
        <Stat
          label="終了予定"
          value={`${projectEnd.getUTCFullYear()}/${projectEnd.getUTCMonth() + 1}/${projectEnd.getUTCDate()}`}
          note={stats.slip ? `計画より ${Math.abs(stats.slip)} 日${stats.slip > 0 ? '遅れ' : '前倒し'}` : undefined}
          warn={(stats.slip ?? 0) > 0}
        />
      )}
      {stats.overdue > 0 && (
        <button type="button" onClick={onShowOverdue} title="期限切れだけを表示" className="hover:underline">
          <Stat label="期限切れ" value={`${stats.overdue} 件`} warn />
        </button>
      )}
      {violations > 0 && (
        <Stat label="日程の矛盾" value={`${violations} 件`} warn title="依存の順番に日程が合っていない箇所（赤い点線の矢印）" />
      )}
      {evm?.spi != null && (
        <Stat
          label="SPI"
          value={evm.spi.toFixed(2)}
          warn={evm.spi < 0.95}
          title={`スケジュール効率。1 未満は計画より遅れ。\n出来高 ${evm.ev.toFixed(1)}h / 計画 ${evm.pv.toFixed(1)}h（予定工数と日程のあるタスクから計算）`}
        />
      )}
      {evm?.cpi != null && (
        <Stat
          label="CPI"
          value={evm.cpi.toFixed(2)}
          warn={evm.cpi < 0.95}
          title={`工数効率。1 未満は予定より工数がかかっている。\n出来高 ${evm.ev.toFixed(1)}h / 実績 ${evm.ac.toFixed(1)}h`}
        />
      )}
      {evm?.eac != null && (
        <Stat
          label="完成時の工数見込み"
          value={`${Math.round(evm.eac)}h`}
          note={`予定 ${Math.round(evm.bac)}h`}
          title="今の工数効率のまま進んだ場合の合計工数（EAC）"
        />
      )}
    </dl>
  );
}

function Stat({
  label,
  value,
  note,
  warn = false,
  title,
}: {
  label: string;
  value: string;
  note?: string;
  warn?: boolean;
  title?: string;
}) {
  return (
    <div className="flex items-baseline gap-1.5" title={title}>
      <dt className="text-gray-500">{label}</dt>
      <dd className={`font-semibold tabular-nums ${warn ? 'text-red-600' : 'text-gray-900'}`}>{value}</dd>
      {note && <dd className="text-[11px] text-gray-500">{note}</dd>}
    </div>
  );
}
