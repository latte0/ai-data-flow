import { GapItem, IssueNode, IssueTree } from '../../../domain';
import { AddIssueNodeUseCase } from './add-issue-node.use-case';
import { CreateIssueTreeUseCase } from './create-issue-tree.use-case';
import { UpdateIssueNodeUseCase } from './update-issue-node.use-case';

type NodeDef = { id: string; label?: string; parentId?: string | null; depth?: number; order?: number; treeId?: string };

function make(defs: NodeDef[] = [], pattern: 'WHY' | 'KPI' = 'WHY') {
  const nodes = new Map(
    defs.map((d) => [
      d.id,
      IssueNode.create(
        {
          treeId: d.treeId ?? 't1',
          parentId: d.parentId ?? null,
          depth: d.depth ?? 0,
          order: d.order ?? 0,
          label: d.label ?? d.id,
        },
        d.id,
      ),
    ]),
  );
  const tree = IssueTree.create({ projectId: 'p1', name: 'ツリー', pattern }, 't1');
  let seq = 0;
  const put = (list: IssueNode[]) => list.forEach((n) => nodes.set(n.id, n));
  const nodeRepo = {
    findById: async (id: string) => nodes.get(id) ?? null,
    findByTreeId: async (treeId: string) => [...nodes.values()].filter((n) => n.treeId === treeId),
    save: jest.fn(async (n: IssueNode) => put([n])),
    saveMany: jest.fn(async (list: IssueNode[]) => put(list)),
    generateId: () => `n${++seq}`,
  };
  const treeRepo = {
    findById: async () => tree,
    save: jest.fn(async () => {}),
    saveWithNodes: jest.fn(async (_t: IssueTree, list: IssueNode[]) => put(list)),
    generateId: () => 't-new',
  };
  const gap = GapItem.create({ projectId: 'p2', businessArea: '別案件' }, 'g2');
  const gapRepo = {
    findById: async (id: string) => (id === 'g2' ? gap : null),
    save: jest.fn(async () => {}),
  };
  const projects = { findById: async () => ({ id: 'p1', organizationId: 'o1' }) };
  const orgs = { isMember: async () => true };
  const access = { assertPrincipalAccess: async () => {} };
  const a = [treeRepo, nodeRepo, projects, orgs, access] as unknown as [any, any, any, any, any];
  return {
    tree,
    nodes,
    nodeRepo,
    treeRepo,
    add: new AddIssueNodeUseCase(...a),
    update: new UpdateIssueNodeUseCase(...a),
    create: new CreateIssueTreeUseCase(
      treeRepo as any,
      nodeRepo as any,
      gapRepo as any,
      projects as any,
      orgs as any,
    ),
  };
}

const who = { userId: 'u1', principal: { id: 'u1' } as any, treeId: 't1' };

describe('UpdateIssueNodeUseCase の親付け替え', () => {
  // root ─ a ─ b ─ c
  const chain: NodeDef[] = [
    { id: 'root' },
    { id: 'a', parentId: 'root', depth: 1 },
    { id: 'b', parentId: 'a', depth: 2 },
    { id: 'c', parentId: 'b', depth: 3 },
  ];

  it('自分の子孫の下には移動できない（循環防止）', async () => {
    const { update, nodes } = make(chain);
    await expect(update.execute({ ...who, nodeId: 'a', parentId: 'c' })).rejects.toThrow(/descendant/);
    expect(nodes.get('a')?.parentId).toBe('root');
  });

  it('付け替えたら配下の depth も直す', async () => {
    const { update, nodes, nodeRepo } = make(chain);
    await update.execute({ ...who, nodeId: 'b', parentId: null });
    expect(['b', 'c'].map((id) => nodes.get(id)?.depth)).toEqual([0, 1]);
    // 本体と配下は 1 回でまとめて保存する（途中で失敗して depth が食い違わないように）
    expect(nodeRepo.saveMany).toHaveBeenCalledTimes(1);
  });

  it('既に循環しているデータでも処理が終わる', async () => {
    const { update, nodes } = make([
      { id: 'x', parentId: 'y', depth: 1 },
      { id: 'y', parentId: 'x', depth: 1 },
    ]);
    await update.execute({ ...who, nodeId: 'x', parentId: null });
    expect(nodes.get('x')?.parentId).toBeNull();
    expect(nodes.get('y')?.depth).toBe(1);
  });

  it('別ツリーの根本原因ノードは指定できない', async () => {
    const { update } = make([...chain, { id: 'other', treeId: 't2' }]);
    await expect(
      update.execute({ ...who, nodeId: 'a', rootCauseNodeId: 'missing' }),
    ).rejects.toThrow(/not found/);
  });
});

describe('AddIssueNodeUseCase', () => {
  it('order を省略したら兄弟の末尾に置く', async () => {
    const { add } = make([
      { id: 'root' },
      { id: 'a', parentId: 'root', depth: 1, order: 0 },
      { id: 'b', parentId: 'root', depth: 1, order: 4 },
    ]);
    expect((await add.execute({ ...who, parentId: 'root', label: 'x' })).order).toBe(5);
    expect((await add.execute({ ...who, parentId: 'a', label: 'y' })).order).toBe(0);
    expect((await add.execute({ ...who, parentId: 'root', label: 'z', order: 2 })).order).toBe(2);
  });
});

describe('AddIssueNodeUseCase.importNodes', () => {
  const n = (label: string, parentIndex: number | null = null, extra = {}) => ({ label, parentIndex, ...extra });

  it('複数の最上位は、自動で作られたルートの子になる', async () => {
    const { add, nodes, treeRepo } = make([{ id: 'root' }]);
    await add.importNodes({ ...who, nodes: [n('A'), n('A-1', 0), n('B')] });
    const byLabel = (label: string) => [...nodes.values()].find((x) => x.label === label)!;
    expect(byLabel('A').parentId).toBe('root');
    expect(byLabel('B').parentId).toBe('root');
    expect([byLabel('A').order, byLabel('B').order]).toEqual([0, 1]);
    expect([byLabel('A-1').parentId, byLabel('A-1').depth]).toEqual([byLabel('A').id, 2]);
    expect(treeRepo.saveWithNodes).toHaveBeenCalledTimes(1);
  });

  it('最上位が1つなら、まだ手付かずのルートをその内容で埋める', async () => {
    const { add, nodes } = make([{ id: 'root', label: 'ツリー' }], 'KPI');
    await add.importNodes({
      ...who,
      rootQuestion: '利益は？',
      nodes: [n('営業利益', null, { kind: 'CAUSE', evidence: '決算書' }), n('売上', 0)],
    });
    expect(nodes.size).toBe(2);
    expect(nodes.get('root')).toMatchObject({ label: '営業利益', evidence: '決算書' });
    const child = [...nodes.values()].find((x) => x.label === '売上');
    expect([child?.parentId, child?.depth]).toEqual(['root', 1]);
  });

  it('既に中身のあるルートは上書きせず、末尾の子として足す', async () => {
    const { add, nodes } = make([{ id: 'root' }, { id: 'a', parentId: 'root', depth: 1, order: 3 }]);
    await add.importNodes({ ...who, nodes: [n('追加')] });
    expect(nodes.get('root')?.label).toBe('root');
    const added = [...nodes.values()].find((x) => x.label === '追加');
    expect([added?.parentId, added?.order]).toEqual(['root', 4]);
  });

  it('子が無くても、書き換え済みのルートは上書きしない', async () => {
    const { add, nodes } = make([{ id: 'root', label: '自分で書いた問い' }]);
    await add.importNodes({ ...who, nodes: [n('追加')] });
    expect(nodes.get('root')?.label).toBe('自分で書いた問い');
    expect([...nodes.values()].find((x) => x.label === '追加')?.parentId).toBe('root');
  });

  it('親の指定が自分より後ろなら、何も保存せずエラーにする', async () => {
    const { add, treeRepo } = make([{ id: 'root' }]);
    await expect(add.importNodes({ ...who, nodes: [n('A', 1), n('B')] })).rejects.toThrow(/parentIndex/);
    expect(treeRepo.saveWithNodes).not.toHaveBeenCalled();
  });
});

describe('CreateIssueTreeUseCase', () => {
  it.each(['missing', 'g2'])('GAP が不正（%s）ならツリーを残さない', async (gapItemId) => {
    const { create, treeRepo } = make();
    await expect(
      create.execute({ userId: 'u1', projectId: 'p1', name: 'x', gapItemId }),
    ).rejects.toThrow();
    expect(treeRepo.saveWithNodes).not.toHaveBeenCalled();
    expect(treeRepo.save).not.toHaveBeenCalled();
  });

  it('type だけ指定しても pattern が揃う', async () => {
    const { create } = make();
    expect(
      await create.execute({ userId: 'u1', projectId: 'p1', name: 'x', type: 'SOLUTION' }),
    ).toMatchObject({ type: 'SOLUTION', pattern: 'HOW' });
  });
});
