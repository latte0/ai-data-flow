import { EntityNotFoundError, Task } from '../../../domain';
import { BulkUpdateTasksUseCase } from './bulk-update-tasks.use-case';
import { CreateTaskUseCase } from './create-task.use-case';
import { UpdateTaskUseCase } from './update-task.use-case';

/** どの参照先もプロジェクト内に見つからない（＝別プロジェクトの ID が渡された）状態。 */
function setup() {
  const task = Task.create({ projectId: 'p1', title: 'a', subProjectId: 'sp-old' }, 't1');
  const save = jest.fn(async () => undefined);
  const saveMany = jest.fn(async () => undefined);
  const repo = {
    generateId: () => 'new',
    findById: async (id: string) => (id === 't1' ? task : null),
    findByProjectId: async () => [task],
    findChildrenByParentId: async () => [],
    save,
    saveMany,
  } as any;
  const projects = { findById: async () => ({ id: 'p1', organizationId: 'o1' }) } as any;
  const orgs = { isMember: async () => true } as any;
  const access = { assertPrincipalAccess: async () => undefined } as any;
  const webhook = { enqueueForEvent: async () => undefined } as any;
  const none = { findMany: async () => [] };
  const prisma = { risk: none, role: none, subProject: none } as any;
  const unused = {} as any;
  return {
    save,
    saveMany,
    create: new CreateTaskUseCase(repo, projects, orgs, unused, unused, unused, access, webhook, prisma),
    update: new UpdateTaskUseCase(repo, projects, orgs, unused, unused, unused, access, webhook, prisma),
    bulk: new BulkUpdateTasksUseCase(repo, projects, orgs, access, webhook, prisma),
  };
}
const by = { userId: 'u1', principal: { id: 'u1' } as any };

describe('タスクの参照先（リスク・担当ロール・領域）は同じプロジェクトのものだけ', () => {
  it.each([{ riskId: 'x' }, { assigneeRoleId: 'x' }, { subProjectId: 'x' }])(
    '作成・更新とも %o を拒否し、保存しない',
    async (refs) => {
      const { create, update, save } = setup();
      await expect(create.execute({ ...by, projectId: 'p1', title: 'b', ...refs })).rejects.toThrow(
        EntityNotFoundError,
      );
      await expect(update.execute({ ...by, taskId: 't1', ...refs })).rejects.toThrow(EntityNotFoundError);
      expect(save).not.toHaveBeenCalled();
    },
  );

  it('一括更新も拒否し、何も保存しない', async () => {
    const { bulk, saveMany } = setup();
    await expect(
      bulk.execute({ ...by, projectId: 'p1', updates: [{ id: 't1', assigneeRoleId: 'x' }] }),
    ).rejects.toThrow(EntityNotFoundError);
    expect(saveMany).not.toHaveBeenCalled();
  });

  it('解除（null）と、値を変えない更新は通る', async () => {
    const { update, save } = setup();
    await update.execute({ ...by, taskId: 't1', riskId: null, subProjectId: 'sp-old', title: 'c' });
    expect(save).toHaveBeenCalledTimes(1);
  });
});
