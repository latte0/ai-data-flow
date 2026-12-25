import { IssueTree } from './issue-tree.entity';

const create = (props: Partial<Parameters<typeof IssueTree.create>[0]>) =>
  IssueTree.create({ projectId: 'p1', name: 'ツリー', ...props }, 't1');

describe('IssueTree の type と pattern', () => {
  it.each([
    ['HOW', 'SOLUTION'],
    ['MECE_ACTION', 'SOLUTION'],
    ['WHY', 'WHY'],
    ['WHAT', 'WHY'],
    ['ISSUE_POINT', 'WHY'],
    ['KPI', 'WHY'],
  ] as const)('pattern=%s だけ指定したら type=%s になる', (pattern, type) => {
    const tree = create({ pattern });
    expect([tree.pattern, tree.type]).toEqual([pattern, type]);
  });

  it.each([
    ['SOLUTION', 'HOW'],
    ['WHY', 'WHY'],
  ] as const)('type=%s だけ指定したら pattern=%s になる', (type, pattern) => {
    const tree = create({ type });
    expect([tree.type, tree.pattern]).toEqual([type, pattern]);
  });

  it('どちらも無ければ従来の既定値（WHY / ISSUE_POINT）', () => {
    const tree = create({});
    expect([tree.type, tree.pattern]).toEqual(['WHY', 'ISSUE_POINT']);
  });

  it('pattern だけ変えたら type も追従する', () => {
    const tree = create({ pattern: 'WHY' });
    tree.changePattern('HOW');
    expect(tree.type).toBe('SOLUTION');
  });

  it('両方を指定した変更は、送られた値のまま', () => {
    const tree = create({});
    tree.changePattern('WHY', 'SOLUTION');
    expect([tree.type, tree.pattern]).toEqual(['SOLUTION', 'WHY']);
  });

  it('type だけ変えたら、合わない pattern だけを直す', () => {
    const tree = create({ pattern: 'MECE_ACTION' });
    tree.changeType('SOLUTION');
    expect(tree.pattern).toBe('MECE_ACTION');
    tree.changeType('WHY');
    expect([tree.type, tree.pattern]).toEqual(['WHY', 'WHY']);
  });

  it('既存行の pattern が打ち手系なら、保存値の type が WHY でも SOLUTION として読む', () => {
    const at = new Date();
    const tree = IssueTree.reconstruct({
      id: 't1',
      projectId: 'p1',
      type: 'WHY',
      pattern: 'HOW',
      name: 'x',
      rootQuestion: null,
      createdAt: at,
      updatedAt: at,
    });
    expect(tree.type).toBe('SOLUTION');
  });
});
