import { EntityNotFoundError } from '../../domain';
import { ImageBoardByIdController, ImageBoardController } from './image-board.controller';

describe('業務イメージボードの領域', () => {
  const now = new Date();
  const write = jest.fn(async () => ({ id: 'b1', projectId: 'p1', createdAt: now, updatedAt: now }));
  const prisma = {
    subProject: {
      findMany: async ({ where }: any) =>
        where.projectId === 'p1' && where.id.in.includes('sp1') ? [{ id: 'sp1' }] : [],
    },
    imageBoard: { findUnique: async () => ({ projectId: 'p1' }), create: write, update: write },
  } as any;
  const list = new ImageBoardController(prisma);
  const byId = new ImageBoardByIdController(prisma, {
    assertPrincipalAccess: async () => undefined,
  } as any);
  const user = { id: 'u1' } as any;
  beforeEach(() => write.mockClear());

  it('別プロジェクトの領域には紐づけない', async () => {
    await expect(list.create('p1', { subProjectId: 'other' })).rejects.toBeInstanceOf(EntityNotFoundError);
    await expect(byId.patch(user, 'b1', { subProjectId: 'other' })).rejects.toBeInstanceOf(
      EntityNotFoundError,
    );
    expect(write).not.toHaveBeenCalled();
  });

  it('同じプロジェクトの領域と「未分類」は保存できる', async () => {
    await list.create('p1', { subProjectId: 'sp1' });
    await byId.patch(user, 'b1', { subProjectId: null });
    expect(write).toHaveBeenCalledTimes(2);
  });
});
