import { BadRequestException } from '@nestjs/common';
import { EntityNotFoundError } from '../../domain';
import { SubProjectController } from './sub-project.controller';

describe('SubProjectController 親領域の検査', () => {
  const rows = [
    { id: 'a', projectId: 'p1', parentId: null },
    { id: 'a1', projectId: 'p1', parentId: 'a' },
    { id: 'a1x', projectId: 'p1', parentId: 'a1' },
    { id: 'b', projectId: 'p1', parentId: null },
    { id: 'other', projectId: 'p2', parentId: null },
  ];
  const write = jest.fn(async ({ data }: any) => ({ id: 'x', ...data }));
  const prisma = {
    subProject: {
      findUnique: async ({ where }: any) => rows.find((r) => r.id === where.id) ?? null,
      findMany: async ({ where }: any) => rows.filter((r) => r.projectId === where.projectId),
      create: write,
      update: write,
    },
  } as any;
  const controller = new SubProjectController(prisma, {
    assertPrincipalAccess: async () => undefined,
  } as any);
  const user = { id: 'u1' } as any;
  beforeEach(() => write.mockClear());

  it.each(['a', 'a1', 'a1x'])('自分自身・自分の下（%s）へは移せない', async (parentId) => {
    await expect(controller.update(user, 'a', { parentId })).rejects.toBeInstanceOf(BadRequestException);
    expect(write).not.toHaveBeenCalled();
  });

  it.each(['other', 'missing'])('別プロジェクト・存在しない親（%s）は断る', async (parentId) => {
    await expect(controller.update(user, 'a', { parentId })).rejects.toBeInstanceOf(EntityNotFoundError);
    await expect(controller.create('p1', { name: '新規', parentId })).rejects.toBeInstanceOf(
      EntityNotFoundError,
    );
    expect(write).not.toHaveBeenCalled();
  });

  it('別の枝へは移せる。null で最上位へ戻せる', async () => {
    await controller.update(user, 'a1', { parentId: 'b' });
    await controller.update(user, 'a1', { parentId: null });
    expect(write.mock.calls.map(([arg]) => arg.data)).toEqual([{ parentId: 'b' }, { parentId: null }]);
  });
});
