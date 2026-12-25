import { SystemRepositoryImpl } from './system.repository.impl';

describe('SystemRepositoryImpl.delete', () => {
  it('そのシステムの導入状況も同じトランザクションで消す（残すと「全体」の行に化ける）', async () => {
    const prisma = {
      adoptionStatus: { deleteMany: jest.fn((args) => ['adoption', args]) },
      system: { delete: jest.fn((args) => ['system', args]) },
      $transaction: jest.fn(async () => []),
    };
    await new SystemRepositoryImpl(prisma as any).delete('s1');
    expect(prisma.$transaction).toHaveBeenCalledWith([
      ['adoption', { where: { systemId: 's1' } }],
      ['system', { where: { id: 's1' } }],
    ]);
  });
});
