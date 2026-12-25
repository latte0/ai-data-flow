import { Task } from '../../../domain';
import { ImportBacklogTasksUseCase } from './import-backlog-tasks.use-case';

function setup(existing: Task[] = []) {
  const byId = new Map(existing.map((t) => [t.id, t]));
  let seq = 0;
  const taskRepository = {
    generateId: () => `new${++seq}`,
    save: async (t: Task) => void byId.set(t.id, t),
    findById: async (id: string) => byId.get(id) ?? null,
    findByProjectId: async () => [...byId.values()],
  };
  const useCase = new ImportBacklogTasksUseCase(
    taskRepository as any,
    { findById: async () => ({ id: 'p1', organizationId: 'o1' }) } as any,
    { isMember: async () => true } as any,
    { assertPrincipalAccess: async () => undefined } as any,
  );
  const run = (...lines: string[]) =>
    useCase.execute({
      userId: 'u1',
      principal: { id: 'u1' } as any,
      projectId: 'p1',
      csv: lines.join('\n'),
    });
  const bySourceKey = (key: string) => [...byId.values()].filter((t) => t.sourceKey === key);
  return { run, byId, bySourceKey };
}

describe('ImportBacklogTasksUseCase', () => {
  it('同じ CSV をもう一度取り込んでも増えず、内容だけ更新される', async () => {
    const { run, byId, bySourceKey } = setup();
    const first = await run('キー,件名,状態,親課題', 'P-1,親,未対応,', 'P-2,子,未対応,P-1');
    expect(first).toMatchObject({ created: 2, updated: 0, skipped: 0, errors: [] });

    const second = await run('キー,件名,状態,親課題', 'P-1,親,完了,', 'P-2,子（改）,処理中,P-1');
    expect(second).toMatchObject({ created: 0, updated: 2, skipped: 0, errors: [] });
    expect(byId.size).toBe(2);

    const [parent] = bySourceKey('BACKLOG:P-1');
    const [child] = bySourceKey('BACKLOG:P-2');
    expect(parent.status).toBe('CLOSED');
    expect(child.title).toBe('子（改）');
    expect(child.parentId).toBe(parent.id);
  });

  it('更新では、CSV に列がない・空の項目に手を付けない', async () => {
    const task = Task.create(
      { projectId: 'p1', sourceKey: 'BACKLOG:P-1', title: '旧', priority: 'HIGH', assigneeName: '山田', milestone: 'M1' },
      't1',
    );
    const { run } = setup([task]);
    await run('キー,件名,担当者', 'P-1,新,');
    expect(task).toMatchObject({ title: '新', priority: 'HIGH', assigneeName: '山田', milestone: 'M1' });
  });

  it('キーのない CSV は毎回新規作成（照合できないため）', async () => {
    const { run, byId } = setup();
    await run('件名', 'a');
    await run('件名', 'a');
    expect(byId.size).toBe(2);
  });

  it('同じキーが 2 行あれば 1 件にまとめ、後の行の内容にして知らせる', async () => {
    const { run, bySourceKey } = setup();
    const out = await run('キー,件名,親課題', 'P-1,先,', 'P-1,後,', 'P-2,子,P-1');
    expect(out).toMatchObject({ created: 2, updated: 0 });
    expect(out.errors).toEqual([expect.objectContaining({ row: 2 })]);
    const [task] = bySourceKey('BACKLOG:P-1');
    expect(task.title).toBe('後');
    expect(bySourceKey('BACKLOG:P-2')[0].parentId).toBe(task.id);
  });

  it('画面で付け替えた親子と CSV の親子が循環するときは、親を変えずに知らせる', async () => {
    const a = Task.create({ projectId: 'p1', sourceKey: 'BACKLOG:P-1', title: 'A', parentId: 't2' }, 't1');
    const b = Task.create({ projectId: 'p1', sourceKey: 'BACKLOG:P-2', title: 'B' }, 't2');
    const { run } = setup([a, b]);
    const out = await run('キー,件名,親課題', 'P-1,A,', 'P-2,B,P-1');
    expect(b.parentId).toBeNull();
    expect(out.errors).toEqual([expect.objectContaining({ row: 2 })]);
  });

  it('時刻付きの期限も、書かれている日付のまま入る', async () => {
    const { run, bySourceKey } = setup();
    await run('キー,件名,期限日', 'P-1,a,2026/09/08 00:00:00');
    expect(bySourceKey('BACKLOG:P-1')[0].dueDate).toEqual(new Date('2026-09-08T00:00:00.000Z'));
  });
});
