import { GapLedgerController } from './gap-ledger.controller';

describe('GapLedgerController の保存', () => {
  function make() {
    const upsert = jest.fn((args: any) => args);
    const prisma = {
      gapItem: { findMany: async () => [{ id: 'g1', projectId: 'p1' }, { id: 'g2', projectId: 'p1' }] },
      gapLedger: { upsert, findMany: async () => [] },
      $transaction: jest.fn(async (ops: unknown[]) => ops),
    } as any;
    return { controller: new GapLedgerController(prisma), upsert, prisma };
  }

  it('送られたキーだけを更新し、送られない行・キーには触れない', async () => {
    const { controller, upsert, prisma } = make();
    await controller.upsertLedgers('p1', { rows: [{ gapId: 'g1', phase: 'P2' }] });
    expect(upsert).toHaveBeenCalledTimes(1);
    expect(upsert.mock.calls[0][0]).toMatchObject({
      where: { gapId: 'g1' },
      update: { phase: 'P2' },
    });
    expect(Object.keys(upsert.mock.calls[0][0].update)).toEqual(['phase']);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('全項目を送る従来の形式もそのまま受け付ける', async () => {
    const { controller, upsert } = make();
    const full = { impact: '1', difficulty: 'LOW', phase: 'Q', toComplete: '', target: '', note: '', order: 0 };
    await controller.upsertLedgers('p1', {
      rows: [{ gapId: 'g1', ...full }, { gapId: 'g2', ...full }],
    });
    expect(upsert.mock.calls.map(([a]) => a.update)).toEqual([full, full]);
  });
});
