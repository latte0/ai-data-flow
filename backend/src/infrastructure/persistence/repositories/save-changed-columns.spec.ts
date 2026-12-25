import { ConstraintRepositoryImpl } from './constraint.repository.impl';
import { GapItemRepositoryImpl } from './gap-item.repository.impl';
import { IssueNodeRepositoryImpl } from './issue-node.repository.impl';
import { TobeRoadmapRepositoryImpl } from './tobe-roadmap.repository.impl';

/** findUnique が常に row を返し、書き込みを記録するだけの Prisma モック。 */
function model(row: Record<string, unknown>) {
  return {
    findUnique: jest.fn(async () => ({ ...row })),
    update: jest.fn(async () => ({})),
    upsert: jest.fn(async () => ({})),
    create: jest.fn(async () => ({})),
  };
}
const at = new Date('2026-01-01T00:00:00Z');
const dataOf = (m: { update: jest.Mock }) => m.update.mock.calls[0][0].data;

describe('更新は変更した列だけを書く（同じ行への並行保存で互いの変更を戻さない）', () => {
  it('GAP', async () => {
    const gapItem = model({
      id: 'g1', projectId: 'p1', phaseId: null, businessArea: '受注', asisDescription: '古い',
      tobeDescription: null, gapDescription: null, priority: 'HIGH', status: 'OPEN', ownerName: null,
      order: 0, outOfScope: false, asisFlowId: null, asisNodeId: null, tobeFlowId: null,
      tobeNodeId: null, issueTreeId: null, createdAt: at, updatedAt: at,
    });
    const repo = new GapItemRepositoryImpl({ gapItem } as any);
    const gap = (await repo.findById('g1'))!;
    gap.resolve();
    await repo.save(gap);
    expect(dataOf(gapItem)).toEqual({ status: 'RESOLVED', updatedAt: gap.updatedAt });
  });

  it('課題ツリーのノード', async () => {
    const issueNode = model({
      id: 'n1', treeId: 't1', parentId: null, depth: 0, order: 0, label: '古い', kind: 'ISSUE',
      verification: 'NA', recommendation: 'NA', evidence: null, rootCauseNodeId: null,
      metadata: { position: { x: 1 } }, createdAt: at, updatedAt: at,
    });
    const repo = new IssueNodeRepositoryImpl({ issueNode } as any);
    const node = (await repo.findById('n1'))!;
    node.updateLabel('新しい');
    await repo.save(node);
    expect(dataOf(issueNode)).toEqual({ label: '新しい', updatedAt: node.updatedAt });
  });

  it('制約条件', async () => {
    const constraint = model({
      id: 'c1', projectId: 'p1', title: '題', description: null, category: null, kind: 'CONSTRAINT',
      order: 0, subProjectId: null, createdAt: at, updatedAt: at,
    });
    const repo = new ConstraintRepositoryImpl({ constraint } as any);
    const c = (await repo.findById('c1'))!;
    c.update({ category: '法令' });
    await repo.update(c);
    expect(dataOf(constraint)).toEqual({ category: '法令', updatedAt: c.updatedAt });
  });

  it('段階設計（TOBEロードマップ）', async () => {
    const tobeRoadmap = model({
      id: 'r1', projectId: 'p1', subProjectId: null, tobeVisionId: null, phase: 'Q', measure: '古い',
      roi: null, cost: null, payback: null, scope: null, order: 0, createdAt: at, updatedAt: at,
    });
    const repo = new TobeRoadmapRepositoryImpl({ tobeRoadmap } as any);
    const roadmap = (await repo.findById('r1'))!;
    roadmap.update({ measure: '新しい' });
    await repo.save(roadmap);
    expect(dataOf(tobeRoadmap)).toEqual({ measure: '新しい', updatedAt: roadmap.updatedAt });
  });
});
