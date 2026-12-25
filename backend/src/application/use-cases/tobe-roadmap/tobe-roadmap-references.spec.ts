import { TobeRoadmap } from '../../../domain';
import { CreateTobeRoadmapUseCase } from './create-tobe-roadmap.use-case';
import { UpdateTobeRoadmapUseCase } from './update-tobe-roadmap.use-case';

describe('段階設計の紐付け', () => {
  const prisma = {
    subProject: {
      findMany: async ({ where }: any) =>
        where.projectId === 'p1' && where.id.in.includes('sp1') ? [{ id: 'sp1' }] : [],
    },
  } as any;
  const row = TobeRoadmap.create({ projectId: 'p1' }, 'r1');
  const repo = {
    findById: async () => row,
    save: jest.fn(async () => {}),
    generateId: () => 'r-new',
  } as any;
  const visions = {
    findById: async (id: string) =>
      ({ v1: { projectId: 'p1' }, vx: { projectId: 'p2' } })[id] ?? null,
  } as any;
  const projects = { findById: async () => ({ id: 'p1', organizationId: 'o1' }) } as any;
  const orgs = { isMember: async () => true } as any;
  const access = { assertPrincipalAccess: async () => {} } as any;
  const create = new CreateTobeRoadmapUseCase(repo, projects, orgs, visions, prisma);
  const update = new UpdateTobeRoadmapUseCase(repo, projects, orgs, access, visions, prisma);
  const who = { userId: 'u1', principal: { id: 'u1' } as any, id: 'r1' };

  it.each([{ subProjectId: 'other' }, { tobeVisionId: 'vx' }, { tobeVisionId: 'missing' }])(
    '別プロジェクト・存在しない ID は保存しない: %o',
    async (refs) => {
      await expect(
        create.execute({ userId: 'u1', projectId: 'p1', ...refs }),
      ).rejects.toThrow(/not found/);
      await expect(update.execute({ ...who, ...refs })).rejects.toThrow(/not found/);
      expect(repo.save).not.toHaveBeenCalled();
    },
  );

  it('同じプロジェクトのものは紐付けられる', async () => {
    expect(
      await update.execute({ ...who, subProjectId: 'sp1', tobeVisionId: 'v1' }),
    ).toMatchObject({ subProjectId: 'sp1', tobeVisionId: 'v1' });
  });
});
