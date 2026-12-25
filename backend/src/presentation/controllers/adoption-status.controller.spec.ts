import { AdoptionStatusController } from './adoption-status.controller';

describe('AdoptionStatusController', () => {
  it('同じ対象の行が重複しているとき、一覧の先頭に来る行（画面に出る行）を更新する', async () => {
    const findMany = jest.fn(async (_args: any) => []);
    const findFirst = jest.fn(async (_args: any) => ({ id: 'a1' }));
    const update = jest.fn(async (_args: any) => ({}));
    const c = new AdoptionStatusController({
      project: { findUnique: async () => ({ organizationId: 'o1' }) },
      user: { findUnique: async () => ({ isSuperAdmin: true }) },
      stakeholder: { findUnique: async () => ({ projectId: 'p1' }) },
      adoptionStatus: { findMany, findFirst, update },
    } as any);

    await c.list({ id: 'u1' } as any, 'p1');
    await c.upsert({ id: 'u1' } as any, 'p1', { stakeholderId: 's1', stage: 'LIVE' });

    expect(findFirst.mock.calls[0][0].orderBy).toEqual(findMany.mock.calls[0][0].orderBy);
    expect(update.mock.calls[0][0].where).toEqual({ id: 'a1' });
  });
});
