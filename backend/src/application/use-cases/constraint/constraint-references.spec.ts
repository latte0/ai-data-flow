import { Constraint } from '../../../domain';
import { CreateConstraintUseCase } from './create-constraint.use-case';
import { UpdateConstraintUseCase } from './update-constraint.use-case';

describe('制約条件の領域', () => {
  const prisma = {
    subProject: {
      findMany: async ({ where }: any) =>
        where.projectId === 'p1' && where.id.in.includes('sp1') ? [{ id: 'sp1' }] : [],
    },
  } as any;
  const constraint = Constraint.create({ projectId: 'p1', title: '題' }, 'c1');
  const repo = {
    findById: async () => constraint,
    create: jest.fn(async () => {}),
    update: jest.fn(async () => {}),
    generateId: () => 'c-new',
  } as any;
  const projects = { findById: async () => ({ id: 'p1', organizationId: 'o1' }) } as any;
  const orgs = { isMember: async () => true } as any;
  const access = { assertPrincipalAccess: async () => {} } as any;
  const create = new CreateConstraintUseCase(repo, projects, orgs, prisma);
  const update = new UpdateConstraintUseCase(repo, projects, orgs, access, prisma);
  const who = { userId: 'u1', principal: { id: 'u1' } as any, constraintId: 'c1' };

  it('別プロジェクトの領域は紐付けられない', async () => {
    await expect(
      create.execute({ userId: 'u1', projectId: 'p1', title: 'x', subProjectId: 'other' }),
    ).rejects.toThrow(/not found/);
    await expect(update.execute({ ...who, subProjectId: 'other' })).rejects.toThrow(/not found/);
    expect(repo.create).not.toHaveBeenCalled();
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('同じプロジェクトの領域と、解除（null）は通る', async () => {
    expect((await update.execute({ ...who, subProjectId: 'sp1' })).subProjectId).toBe('sp1');
    expect((await update.execute({ ...who, subProjectId: null })).subProjectId).toBeNull();
  });
});
