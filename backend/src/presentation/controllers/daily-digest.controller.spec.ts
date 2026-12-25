import { DailyDigestController } from './daily-digest.controller';

const user = { id: 'u1' } as any;

function setup() {
  const create = { execute: jest.fn(async () => ({})) };
  const list = { execute: jest.fn(async () => []) };
  return { create, list, c: new DailyDigestController(create as any, list as any) };
}

describe('DailyDigestController の対象日（日本時間の暦日に揃える）', () => {
  it.each(['2026-09-08', '2026-09-08T00:00:00+09:00', '2026-09-08T08:30:00+09:00'])(
    '%s で作成すると 9/8 の分になる',
    async (date) => {
      const { c, create } = setup();
      await c.create(user, 'p1', { date, content: '本文' });
      expect(create.execute).toHaveBeenCalledWith(
        expect.objectContaining({ date: new Date('2026-09-08T00:00:00.000Z') }),
      );
    },
  );

  it('一覧の絞り込みも同じ暦日で行う', async () => {
    const { c, list } = setup();
    await c.list(user, 'p1', '2026-09-08T00:00:00+09:00', '2026-09-09');
    expect(list.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        fromDate: new Date('2026-09-08T00:00:00.000Z'),
        toDate: new Date('2026-09-09T00:00:00.000Z'),
      }),
    );
  });
});
