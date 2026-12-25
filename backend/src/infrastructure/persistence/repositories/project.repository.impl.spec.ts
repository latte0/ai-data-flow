import { ProjectRepositoryImpl } from './project.repository.impl';

describe('ProjectRepositoryImpl.delete', () => {
  it('複数プロジェクトに紐付くAPIキーは、残りのプロジェクトへ付け替えてから削除する', async () => {
    // ApiKey.projectId（先頭の紐付け）は Cascade のため、そのまま消すとキーごと消えてしまう。
    const calls: string[] = [];
    const prisma = {
      apiKey: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'k-multi', projects: [{ projectId: 'p-1' }, { projectId: 'p-2' }] },
          { id: 'k-single', projects: [{ projectId: 'p-1' }] },
        ]),
        update: jest.fn((args: any) => { calls.push(`key:${args.where.id}->${args.data.projectId}`); return args; }),
      },
      projectKnowledgeSettings: { deleteMany: jest.fn(() => { calls.push('settings'); return {}; }) },
      project: { delete: jest.fn(() => { calls.push('project'); return {}; }) },
      $transaction: jest.fn().mockResolvedValue([]),
    } as any;

    await new ProjectRepositoryImpl(prisma).delete('p-1');

    expect(calls).toEqual(['key:k-multi->p-2', 'settings', 'project']);
    // 途中で失敗したら全部戻るよう、1つのトランザクションにまとめる
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.$transaction.mock.calls[0][0]).toHaveLength(3);
  });
});
