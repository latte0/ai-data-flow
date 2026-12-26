import { RoleController } from './role.controller';

describe('RoleController', () => {
  it('一覧に、ロールを使っている業務フローの数を付ける', async () => {
    const getRoles = { execute: jest.fn().mockResolvedValue([{ id: 'r1', type: 'HUMAN' }, { id: 'r2', type: 'HUMAN' }]) };
    // 同じフローの中に工程がいくつあっても、groupBy で1行になる
    const groupBy = jest.fn().mockResolvedValue([
      { roleId: 'r1', flowId: 'f1' },
      { roleId: 'r1', flowId: 'f2' },
    ]);
    const controller = new RoleController(
      {} as never,
      getRoles as never,
      {} as never,
      {} as never,
      { flowNode: { groupBy } } as never,
      {} as never,
    );
    expect((await controller.findByProject('p1')).map((r) => r.usageCount)).toEqual([2, 0]);
    expect(groupBy).toHaveBeenCalledWith({ by: ['roleId', 'flowId'], where: { role: { projectId: 'p1' } } });
  });
});
