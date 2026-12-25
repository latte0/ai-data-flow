import { EntityNotFoundError } from '../../domain';
import { assertProjectReferences } from './assert-project-references';

/** テーブル名 → { ID: 所属プロジェクト } を持つ最小の Prisma モック。 */
function makePrisma(rows: Record<string, Record<string, string>>) {
  const model = (name: string) => ({
    findMany: jest.fn(async ({ where }: any) =>
      Object.entries(rows[name] ?? {})
        .filter(([id, projectId]) => where.id.in.includes(id) && projectId === where.projectId)
        .map(([id]) => ({ id })),
    ),
  });
  return {
    risk: model('risk'),
    role: model('role'),
    subProject: model('subProject'),
    stakeholder: model('stakeholder'),
    meeting: model('meeting'),
  } as any;
}

describe('assertProjectReferences', () => {
  const rows = {
    risk: { r1: 'p1', r2: 'p2' },
    role: { role1: 'p1' },
    subProject: { sp1: 'p1', sp2: 'p2' },
    stakeholder: { s2: 'p2' },
    meeting: { m2: 'p2' },
  };

  it('同じプロジェクトのものだけなら通る。未指定と null（解除）は調べない', async () => {
    const prisma = makePrisma(rows);
    await assertProjectReferences(prisma, 'p1', [
      { riskId: 'r1', assigneeRoleId: 'role1', subProjectId: 'sp1' },
      { subProjectId: 'sp1', riskId: null },
      {},
    ]);
    expect(prisma.subProject.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.meeting.findMany).not.toHaveBeenCalled();
  });

  it.each([
    { riskId: 'r2' },
    { assigneeRoleId: '存在しない' },
    { subProjectId: 'sp2' },
    { stakeholderId: 's2' },
    { meetingId: 'm2' },
    { riskId: '' },
  ])('別プロジェクト・存在しない ID は見つからない扱い: %o', async (refs) => {
    await expect(assertProjectReferences(makePrisma(rows), 'p1', [{}, refs])).rejects.toThrow(
      EntityNotFoundError,
    );
  });
});
