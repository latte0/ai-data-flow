import { KnowledgeRepositoryImpl } from './knowledge.repository.impl';

/** updateMany / deleteMany を実際の配列に適用する小さなテーブル。 */
function table(rows: any[]) {
  const hit = (row: any, where: any): boolean =>
    Object.entries(where).every(([key, value]: [string, any]) => {
      if (key === 'OR') return value.some((w: any) => hit(row, w));
      if (value && typeof value === 'object' && 'in' in value) return value.in.includes(row[key]);
      return row[key] === value;
    });
  return {
    rows,
    findMany: jest.fn(async ({ where }: any) => rows.filter((r) => hit(r, where)).map((r) => ({ ...r }))),
    deleteMany: jest.fn(async ({ where }: any) => {
      for (let i = rows.length - 1; i >= 0; i--) if (hit(rows[i], where)) rows.splice(i, 1);
    }),
    updateMany: jest.fn(async ({ where, data }: any) => {
      rows.filter((r) => hit(r, where)).forEach((r) => Object.assign(r, data));
    }),
    count: jest.fn(async ({ where }: any) => rows.filter((r) => hit(r, where)).length),
  };
}

describe('KnowledgeRepositoryImpl.mergeNodes', () => {
  it('図のノードとの紐付けとフォルダ分類を残し、重複は1つにする', async () => {
    const links = table([
      { knowledgeNodeId: 'src', diagramKind: 'FLOW', diagramNodeId: 'd1' },
      { knowledgeNodeId: 'src', diagramKind: 'FLOW', diagramNodeId: 'd2' },
      { knowledgeNodeId: 'dst', diagramKind: 'FLOW', diagramNodeId: 'd1' },
    ]);
    // findMany の select に合わせ、target 側の紐付けは種別とノードだけを返す
    links.findMany.mockImplementation(async () => [{ diagramKind: 'FLOW', diagramNodeId: 'd1' }]);
    const item = { projectId: 'p1', itemType: 'KNOWLEDGE_NODE' };
    const items = table([
      { ...item, itemId: 'src', folderId: 'f1' },
      { ...item, itemId: 'src', folderId: 'f2' },
      { ...item, itemId: 'dst', folderId: 'f1' },
      { ...item, itemType: 'RAG', itemId: 'src', folderId: 'f3' }, // 種別違いは触らない
    ]);
    const order: string[] = [];
    links.updateMany.mockImplementationOnce(async ({ where, data }: any) => {
      order.push('links');
      links.rows.filter((r) => r.knowledgeNodeId === where.knowledgeNodeId).forEach((r) => Object.assign(r, data));
    });
    const tx = {
      knowledgeMention: table([]),
      knowledgeRelation: table([]),
      knowledgeNodeLink: links,
      knowledgeFolderItem: items,
      knowledgeNode: {
        delete: jest.fn(async () => void order.push('delete')),
        update: jest.fn(),
      },
    };
    const prisma = {
      knowledgeNode: { findUnique: jest.fn(async ({ where }: any) => ({ id: where.id, projectId: 'p1', type: 'ENTITY' })) },
      $transaction: jest.fn(async (fn: any) => fn(tx)),
    };

    await new KnowledgeRepositoryImpl(prisma as any).mergeNodes('src', 'dst');

    expect(links.rows.map((r) => `${r.knowledgeNodeId}:${r.diagramNodeId}`).sort()).toEqual(['dst:d1', 'dst:d2']);
    expect(items.rows.filter((r) => r.itemType === 'KNOWLEDGE_NODE').map((r) => `${r.itemId}:${r.folderId}`).sort())
      .toEqual(['dst:f1', 'dst:f2']);
    expect(items.rows.find((r) => r.itemType === 'RAG').itemId).toBe('src');
    expect(order).toEqual(['links', 'delete']); // Cascade で消える前に付け替える
  });
});
