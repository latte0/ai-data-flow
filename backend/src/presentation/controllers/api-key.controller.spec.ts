import { ApiKeyController } from './api-key.controller';
import { ForbiddenError } from '../../domain';

// APIキーやトークンから新しいキーを作れると、範囲の狭いキーで広いキーを発行できてしまう。
describe('ApiKeyController（画面ログイン限定）', () => {
  const make = () => {
    const prisma = {
      organization: { findUnique: jest.fn().mockResolvedValue({ id: 'org-1' }) },
      user: { findUnique: jest.fn().mockResolvedValue({ isSuperAdmin: false }) },
      organizationMember: { findUnique: jest.fn().mockResolvedValue({ role: 'OWNER' }) },
      apiKey: {
        create: jest.fn().mockResolvedValue({ id: 'k-new', createdAt: new Date(0) }),
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    } as any;
    const svc = { generate: () => ({ key: 'sk_x', keyHash: 'h', keyPrefix: 'sk_x' }) } as any;
    return { ctl: new ApiKeyController(prisma, svc), prisma };
  };
  const dto = { name: 'n', role: 'COMPANY_ADMIN', organizationId: 'org-1' } as any;

  const principals: [string, any][] = [
    ['APIキー', { id: 'u1', email: '', apiKeyId: 'k1', apiKeyRole: 'GENERAL_USER', organizationId: 'org-1' }],
    ['ユーザー追従トークン', { id: 'u1', scopeOrgId: null }],
    ['会社スコープトークン', { id: 'u1', scopeOrgId: 'org-1' }],
  ];

  it.each(principals)('%s では発行・一覧・失効できない', async (_label, user) => {
    const { ctl, prisma } = make();
    await expect(ctl.create(user, dto)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(ctl.list(user)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(ctl.revoke(user, 'k1')).rejects.toBeInstanceOf(ForbiddenError);
    expect(prisma.apiKey.create).not.toHaveBeenCalled();
    expect(prisma.apiKey.updateMany).not.toHaveBeenCalled();
  });

  it('画面ログイン中の会社管理者は発行できる', async () => {
    const { ctl } = make();
    await expect(ctl.create({ id: 'u1', email: 'a@b.c' }, dto)).resolves.toMatchObject({ key: 'sk_x' });
  });
});
