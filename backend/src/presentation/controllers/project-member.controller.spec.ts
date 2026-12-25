import { ProjectMemberController, ProjectMyAccessController } from './project-member.controller';
import { ProjectAccessService } from '../../infrastructure/services/project-access.service';
import { ForbiddenError } from '../../domain';

/** 発行者 admin-1 は org-1 の OWNER。p-1 は org-1、p-2 は org-2（admin-1 は org-2 でも OWNER）。 */
const makePrisma = () =>
  ({
    project: {
      findUnique: jest.fn(({ where }: any) =>
        Promise.resolve({ organizationId: where.id === 'p-1' ? 'org-1' : 'org-2' }),
      ),
    },
    user: { findUnique: jest.fn().mockResolvedValue({ isSuperAdmin: false }) },
    organizationMember: {
      findUnique: jest.fn().mockResolvedValue({ id: 'm', role: 'OWNER' }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    projectMember: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn().mockResolvedValue(null),
      upsert: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  }) as any;

describe('ProjectMemberController の管理者ゲート', () => {
  const make = () => {
    const prisma = makePrisma();
    return { prisma, ctl: new ProjectMemberController(prisma, new ProjectAccessService(prisma)) };
  };
  const key = (role: string, organizationId: string | null) =>
    ({ id: 'admin-1', email: '', apiKeyId: 'k', apiKeyRole: role, organizationId, projectId: 'p-1', projectIds: ['p-1'] }) as any;

  it('画面ログインの会社管理者は従来どおり操作できる', async () => {
    const { ctl } = make();
    await expect(ctl.list({ id: 'admin-1', email: 'a@b.c' }, 'p-1')).resolves.toEqual([]);
  });

  it('COMPANY_ADMIN キーは自社のプロジェクトだけ操作できる', async () => {
    const { ctl, prisma } = make();
    await ctl.setAccess(key('COMPANY_ADMIN', 'org-1'), 'p-1', 'u-2', { accessLevel: 'VIEW' });
    expect(prisma.projectMember.upsert).toHaveBeenCalled();
    await expect(
      ctl.setAccess(key('COMPANY_ADMIN', 'org-1'), 'p-2', 'u-2', { accessLevel: 'VIEW' }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('GENERAL_USER キーは発行者が管理者でもメンバーを操作できない', async () => {
    const { ctl, prisma } = make();
    const user = key('GENERAL_USER', 'org-1');
    await expect(ctl.list(user, 'p-1')).rejects.toBeInstanceOf(ForbiddenError);
    await expect(ctl.setAccess(user, 'p-1', 'u-2', { accessLevel: 'EDIT' })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(ctl.removeAccess(user, 'p-1', 'u-2')).rejects.toBeInstanceOf(ForbiddenError);
    expect(prisma.projectMember.upsert).not.toHaveBeenCalled();
    expect(prisma.projectMember.deleteMany).not.toHaveBeenCalled();
  });

  it('会社の紐付かない旧キーは発行者の権限で判定する（後方互換）', async () => {
    const { ctl } = make();
    await expect(ctl.list(key('GENERAL_USER', null), 'p-1')).resolves.toEqual([]);
  });

  it('会社スコープトークンは発行会社のプロジェクトだけ操作できる', async () => {
    const { ctl } = make();
    const user = { id: 'admin-1', scopeOrgId: 'org-1' } as any;
    await expect(ctl.list(user, 'p-1')).resolves.toEqual([]);
    await expect(ctl.list(user, 'p-2')).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe('ProjectMyAccessController', () => {
  it('APIキーでは発行者ではなくキー自身の範囲で答える', async () => {
    const ctl = new ProjectMyAccessController(new ProjectAccessService(makePrisma()));
    const user = { id: 'admin-1', email: '', apiKeyRole: 'GENERAL_USER', organizationId: 'org-1', projectIds: ['p-1'] } as any;
    await expect(ctl.myAccess(user, 'p-1')).resolves.toEqual({ accessLevel: 'EDIT' });
    await expect(ctl.myAccess(user, 'p-2')).resolves.toEqual({ accessLevel: null });
  });
});
