import { ProjectReadinessController } from './project-readiness.controller';

function setup(charter: unknown) {
  const count = jest.fn(async () => 0);
  const prisma: any = new Proxy(
    {
      project: { findUnique: jest.fn(async () => ({ name: 'PJ' })) },
      projectCharter: { findUnique: jest.fn(async () => charter) },
    } as any,
    { get: (target, key: string) => target[key] ?? { count } },
  );
  return new ProjectReadinessController(prisma, {} as any, {} as any);
}

async function sections(charter: unknown) {
  const report = await setup(charter).getReadiness('p1');
  const all = report.groups.flatMap((g) => g.sections);
  return Object.fromEntries(all.map((s) => [s.key, s]));
}

describe('充実度（背景・目的）', () => {
  it('昔からの文章が3つとも書かれていれば、今までどおり「充実」', async () => {
    const { charter } = await sections({
      background: 'a', purpose: 'b', successCriteria: 'c', details: null,
    });
    expect(charter).toMatchObject({ count: 3, target: 3, status: 'rich', group: '背景・目的' });
  });

  it('行があるだけで中身が空なら「未着手」', async () => {
    const result = await sections({ background: '', purpose: null, successCriteria: null, details: null });
    expect(result.charter).toMatchObject({ count: 0, status: 'empty' });
    expect(result.companyResources).toMatchObject({ count: 0, target: 9, status: 'empty' });
    expect((await sections(null)).charter.status).toBe('empty');
  });

  it('小項目と 人・もの・金 の記入を数える', async () => {
    const result = await sections({
      background: null, purpose: null, successCriteria: null,
      details: {
        background: { problem: 'x' },
        resources: { people: { asis: 'a', tobe: 'b' }, money: { gap: 'c' } },
      },
    });
    expect(result.charter).toMatchObject({ count: 1, status: 'started' });
    expect(result.companyResources).toMatchObject({ count: 3, status: 'started', group: '背景・目的' });
  });
});
