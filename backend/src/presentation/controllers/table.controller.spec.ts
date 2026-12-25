import { EntityNotFoundError } from '../../domain';
import { TableController } from './table.controller';

function build(rows: unknown[] = []) {
  const prisma = { table: { findMany: jest.fn().mockResolvedValue(rows) } };
  const tables = {
    findByProjectId: jest.fn().mockResolvedValue([]),
    findById: jest.fn().mockResolvedValue(null),
  };
  const controller = new TableController(
    tables as never,
    {} as never,
    {} as never,
    prisma as never,
    {} as never,
  );
  return { controller, prisma, tables };
}

const column = {
  id: 'c1',
  name: 'id',
  displayName: null,
  order: 0,
  crudMappings: [
    { id: 'm1', operation: 'CREATE', roleId: 'r1', flowId: null, flowNodeId: null, how: null },
  ],
};

describe('TableController.getByProjectId', () => {
  it('include=columns のとき、カラムと CRUD の登録を返す（CRUD表の元データ）', async () => {
    const { controller, prisma } = build([
      { id: 't1', projectId: 'p1', name: 'orders', displayName: '発注', columns: [column] },
    ]);

    const result = await controller.getByProjectId('p1', 'columns');

    expect(result).toEqual([
      expect.objectContaining({ id: 't1', displayName: '発注', columns: [column] }),
    ]);
    expect(prisma.table.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { projectId: 'p1' } }),
    );
  });

  it('指定が無ければ、これまでどおりテーブルだけを返す', async () => {
    const { controller, prisma, tables } = build();

    await controller.getByProjectId('p1');

    expect(tables.findByProjectId).toHaveBeenCalledWith('p1');
    expect(prisma.table.findMany).not.toHaveBeenCalled();
  });
});

describe('TableController: 存在しないテーブル', () => {
  it.each([
    ['取得', (c: TableController) => c.getById({ id: 'u1' } as never, 'none')],
    ['更新', (c: TableController) => c.update({ id: 'u1' } as never, 'none', { name: 'x' } as never)],
  ])('%sは 200 ではなく「見つかりません」のエラーにする', async (_name, act) => {
    await expect(act(build().controller)).rejects.toBeInstanceOf(EntityNotFoundError);
  });
});
