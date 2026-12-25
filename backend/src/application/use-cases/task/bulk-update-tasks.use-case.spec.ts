import { Task, TaskIssueType } from '../../../domain';
import { AddTaskDependencyUseCase } from './add-task-dependency.use-case';
import { BulkUpdateTasksUseCase } from './bulk-update-tasks.use-case';

const day = (s: string) => new Date(`${s}T00:00:00.000Z`);

function make(
  defs: Array<{
    id: string;
    parentId?: string;
    issueType?: TaskIssueType;
    start?: string;
    due?: string;
    projectId?: string;
  }>,
  deps: Array<{ predecessorId: string; successorId: string }> = [],
) {
  const tasks = new Map(
    defs.map((d) => [
      d.id,
      Task.create(
        {
          projectId: d.projectId ?? 'p1',
          title: d.id,
          parentId: d.parentId,
          issueType: d.issueType,
          startDate: d.start ? day(d.start) : null,
          dueDate: d.due ? day(d.due) : null,
        },
        d.id,
      ),
    ]),
  );
  const saveMany = jest.fn(async () => {});
  const repo = {
    findById: async (id: string) => tasks.get(id) ?? null,
    findByProjectId: async (p: string) => [...tasks.values()].filter((t) => t.projectId === p),
    findChildrenByParentId: async (p: string) => [...tasks.values()].filter((t) => t.parentId === p),
    findDependenciesByProjectId: async () => deps.map((d, i) => ({ id: `d${i}`, ...d })),
    save: async () => {},
    saveMany,
    addDependency: jest.fn(async (predecessorId: string, successorId: string, o: object) => ({
      id: 'new',
      predecessorId,
      successorId,
      ...o,
    })),
  };
  const projects = { findById: async () => ({ id: 'p1', organizationId: 'o1' }) };
  const orgs = { isMember: async () => true };
  const access = { assertPrincipalAccess: async () => {} };
  const webhook = { enqueueForEvent: jest.fn(async () => {}) };
  const args = [repo, projects, orgs, access] as const;
  return {
    tasks,
    repo,
    webhook,
    bulk: new BulkUpdateTasksUseCase(
      ...(args as unknown as [any, any, any, any]),
      webhook as any,
      {} as any, // 参照先の検証（task-references.spec.ts）はここでは通らない
    ),
    addDep: new AddTaskDependencyUseCase(...(args as unknown as [any, any, any, any])),
  };
}
const base = { userId: 'u1', principal: { id: 'u1' }, projectId: 'p1' };

describe('BulkUpdateTasksUseCase', () => {
  it('日程をまとめて動かし、親の期間も子に合わせる', async () => {
    const m = make([
      { id: 'parent', start: '2026-01-01', due: '2026-01-10' },
      { id: 'a', parentId: 'parent', start: '2026-01-01', due: '2026-01-05' },
      { id: 'b', parentId: 'parent', start: '2026-01-06', due: '2026-01-10' },
    ]);
    await m.bulk.execute({
      ...base,
      updates: [
        { id: 'a', startDate: day('2026-01-03'), dueDate: day('2026-01-07') },
        { id: 'b', startDate: day('2026-01-08'), dueDate: day('2026-01-12') },
      ],
    });
    expect(m.repo.saveMany).toHaveBeenCalledTimes(1);
    expect(m.tasks.get('parent')!.startDate).toEqual(day('2026-01-03'));
    expect(m.tasks.get('parent')!.dueDate).toEqual(day('2026-01-12'));
  });

  it('並び順だけの変更では Webhook を鳴らさない', async () => {
    const m = make([{ id: 'a' }, { id: 'b' }]);
    await m.bulk.execute({
      ...base,
      updates: [
        { id: 'a', order: 1 },
        { id: 'b', order: 0, sprint: 'S1' },
      ],
    });
    expect(m.webhook.enqueueForEvent.mock.calls.map((c: any[]) => c[2].id)).toEqual(['b']);
  });

  it('一緒に送った変更どうしで親子が循環する場合も拒否し、何も保存しない', async () => {
    const m = make([{ id: 'a' }, { id: 'b' }]);
    await expect(
      m.bulk.execute({
        ...base,
        updates: [
          { id: 'a', parentId: 'b' },
          { id: 'b', parentId: 'a' },
        ],
      }),
    ).rejects.toThrow('配下');
    expect(m.repo.saveMany).not.toHaveBeenCalled();
  });

  it('エピックに指定できるのは、同じプロジェクトのエピックだけ', async () => {
    const m = make([
      { id: 'epic', issueType: 'EPIC' },
      { id: 'story', issueType: 'STORY' },
      { id: 'a' },
      { id: 'foreign', issueType: 'EPIC', projectId: 'p2' },
    ]);
    await m.bulk.execute({ ...base, updates: [{ id: 'a', epicId: 'epic' }] });
    expect(m.tasks.get('a')!.epicId).toBe('epic');
    for (const epicId of ['story', 'foreign']) {
      await expect(m.bulk.execute({ ...base, updates: [{ id: 'a', epicId }] })).rejects.toThrow();
    }
  });

  it('他プロジェクトのタスクは更新できない', async () => {
    const m = make([{ id: 'x', projectId: 'p2' }]);
    await expect(m.bulk.execute({ ...base, updates: [{ id: 'x', order: 1 }] })).rejects.toThrow();
  });
});

describe('AddTaskDependencyUseCase', () => {
  const add = { userId: 'u1', principal: { id: 'u1' } };

  it('間接的な循環（A→B→C のとき C→A）を拒否する', async () => {
    const m = make(
      [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      [
        { predecessorId: 'a', successorId: 'b' },
        { predecessorId: 'b', successorId: 'c' },
      ],
    );
    await expect(
      m.addDep.execute({ ...add, predecessorId: 'c', successorId: 'a' }),
    ).rejects.toThrow('循環');
  });

  it('親子のあいだの依存を拒否する', async () => {
    const m = make([{ id: 'p' }, { id: 'c', parentId: 'p' }]);
    await expect(
      m.addDep.execute({ ...add, predecessorId: 'p', successorId: 'c' }),
    ).rejects.toThrow('親子');
  });

  it('依存タイプとラグを渡せる', async () => {
    const m = make([{ id: 'a' }, { id: 'b' }]);
    const out = await m.addDep.execute({
      ...add,
      predecessorId: 'a',
      successorId: 'b',
      type: 'SS',
      lagDays: 2,
    });
    expect(out).toMatchObject({ type: 'SS', lagDays: 2 });
  });
});
