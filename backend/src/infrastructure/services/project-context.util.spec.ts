import { buildProjectContextText } from './project-context.util';

function makePrisma(charter: unknown, screens: unknown[] = []) {
  return {
    role: { findMany: jest.fn(async () => [{ name: '購買' }]) },
    system: { findMany: jest.fn(async () => []) },
    informationType: { findMany: jest.fn(async () => [{ name: '注文書' }]) },
    projectCharter: { findUnique: jest.fn(async () => charter) },
    screen: { findMany: jest.fn(async () => screens) },
  } as any;
}

describe('buildProjectContextText', () => {
  it('背景・目的が無い案件では、今までと同じ文になる', async () => {
    await expect(buildProjectContextText(makePrisma(null), 'p1')).resolves.toBe(
      '既存ロール（レーン）: 購買\n情報種別（INPUT/OUTPUT）: 注文書',
    );
  });

  it('昔からの文章と小項目の両方を、参考として後ろに付ける', async () => {
    const text = await buildProjectContextText(
      makePrisma({
        background: '手作業が多い',
        purpose: null,
        successCriteria: null,
        details: { resources: { people: { gap: '1人足りない' } } },
      }),
      'p1',
    );
    expect(text).toBe(
      [
        '既存ロール（レーン）: 購買',
        '情報種別（INPUT/OUTPUT）: 注文書',
        'プロジェクトの背景・目的（参考。ここに書かれた目標や不足を、業務の手順として足さないこと）:',
        '背景: 手作業が多い',
        '人のGAP: 1人足りない',
      ].join('\n'),
    );
  });

  it('成功基準の判定する人は、登録されている名前で渡す', async () => {
    const prisma = makePrisma({ details: { success: { criteria: [{ id: 'c1', criterion: '2件以下', judgeIds: ['s1'] }] } } });
    prisma.stakeholder = { findMany: jest.fn(async () => [{ id: 's1', name: '田中 誠' }]) };
    await expect(buildProjectContextText(prisma, 'p1')).resolves.toContain('成功の判定: 2件以下（判定する人: 田中 誠）');
    expect(prisma.stakeholder.findMany.mock.calls[0][0].where).toEqual({ projectId: 'p1', id: { in: ['s1'] } });
  });

  it('画面の一覧は、背景・目的より前に置く', async () => {
    const text = await buildProjectContextText(
      makePrisma({ background: '手作業が多い' }, [{ code: 'S-01', name: '受注一覧' }]),
      'p1',
    );
    expect(text.split('\n').slice(2)).toEqual([
      '画面: S-01 受注一覧',
      'プロジェクトの背景・目的（参考。ここに書かれた目標や不足を、業務の手順として足さないこと）:',
      '背景: 手作業が多い',
    ]);
  });
});
