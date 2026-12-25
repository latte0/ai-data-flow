import { TobeVision } from '../../../domain';
import { CreateTobeVisionUseCase } from './create-tobe-vision.use-case';
import { UpdateTobeVisionUseCase } from './update-tobe-vision.use-case';

describe('あるべき姿の領域', () => {
  const prisma = {
    subProject: {
      findMany: async ({ where }: any) =>
        where.projectId === 'p1' && where.id.in.includes('sp1') ? [{ id: 'sp1' }] : [],
    },
  } as any;
  const row = TobeVision.create({ projectId: 'p1' }, 'v1');
  const repo = {
    findById: async () => row,
    save: jest.fn(async () => {}),
    generateId: () => 'v-new',
  } as any;
  const projects = { findById: async () => ({ id: 'p1', organizationId: 'o1' }) } as any;
  const orgs = { isMember: async () => true } as any;
  const flows = { findById: async () => null } as any;
  const access = { assertPrincipalAccess: async () => {} } as any;
  const create = new CreateTobeVisionUseCase(repo, projects, orgs, flows, prisma);
  const update = new UpdateTobeVisionUseCase(repo, projects, orgs, flows, access, prisma);
  const who = { userId: 'u1', principal: { id: 'u1' } as any, id: 'v1' };

  it('別プロジェクトの領域は保存しない', async () => {
    await expect(
      create.execute({ userId: 'u1', projectId: 'p1', subProjectId: 'other' }),
    ).rejects.toThrow(/not found/);
    await expect(update.execute({ ...who, subProjectId: 'other' })).rejects.toThrow(/not found/);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('同じプロジェクトの領域は紐づけられる', async () => {
    expect(await update.execute({ ...who, subProjectId: 'sp1' })).toMatchObject({ subProjectId: 'sp1' });
  });
});
