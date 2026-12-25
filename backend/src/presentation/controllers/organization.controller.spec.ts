import { OrganizationController } from './organization.controller';
import { ForbiddenError, ValidationError } from '../../domain';

// assertCompanyAdmin は private。スコープ検査ブランチは DB 照会前に throw するので、
// getMembers を「別会社スコープのトークン」で呼ぶと prisma に触れず Forbidden になることで検証する。
describe('OrganizationController scope gate', () => {
  const makeController = () => {
    const prisma = {
      user: { findUnique: jest.fn() },
      organizationMember: { findUnique: jest.fn(), findMany: jest.fn() },
    } as any;
    const ctrl = new OrganizationController(
      {} as any, // CreateOrganizationUseCase
      {} as any, // GetOrganizationsUseCase
      prisma,
      {} as any, // CryptoService
      {} as any, // PasswordHashService
      {} as any, // UserApiTokenService
    );
    return { ctrl, prisma };
  };

  it('別会社スコープのトークンは Forbidden（DB照会前に弾く）', async () => {
    const { ctrl, prisma } = makeController();
    const user = { id: 'member-1', email: '', scopeOrgId: 'org-OTHER' } as any;
    await expect(ctrl.getMembers(user, 'org-9')).rejects.toBeInstanceOf(ForbiddenError);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('自社スコープのトークンでも会社の管理操作はできない（画面ログイン限定）', async () => {
    const { ctrl, prisma } = makeController();
    prisma.organizationMember.findUnique.mockResolvedValue({ role: 'OWNER' });
    const user = { id: 'member-1', email: '', scopeOrgId: 'org-9' } as any;
    await expect(ctrl.getMembers(user, 'org-9')).rejects.toBeInstanceOf(ForbiddenError);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('APIキーは発行者が会社管理者でも会社の管理操作はできない', async () => {
    const { ctrl, prisma } = makeController();
    prisma.organizationMember.findUnique.mockResolvedValue({ role: 'OWNER' });
    const user = { id: 'admin-1', email: '', apiKeyId: 'k1', apiKeyRole: 'COMPANY_ADMIN', organizationId: 'org-9' } as any;
    await expect(ctrl.getSettings(user, 'org-9')).rejects.toBeInstanceOf(ForbiddenError);
    await expect(ctrl.updateMember(user, 'org-9', 'u', { password: 'new-password' })).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('ログインユーザーは会社管理者なら通過、非管理者は Forbidden', async () => {
    const { ctrl, prisma } = makeController();
    prisma.user.findUnique.mockResolvedValue({ isSuperAdmin: false });
    prisma.organizationMember.findMany.mockResolvedValue([]);
    const user = { id: 'admin-1', email: '' } as any;
    prisma.organizationMember.findUnique.mockResolvedValue({ role: 'MEMBER' });
    await expect(ctrl.getMembers(user, 'org-9')).rejects.toBeInstanceOf(ForbiddenError);
    prisma.organizationMember.findUnique.mockResolvedValue({ role: 'OWNER' });
    await expect(ctrl.getMembers(user, 'org-9')).resolves.toEqual([]);
  });
});

/** ユーザー/メンバーをメモリに持つ最小の Prisma もどき。 */
function memoryPrisma(users: any[], members: any[], org: any = {}) {
  const pick = (row: any) => (row ? { ...row } : null);
  return {
    users,
    members,
    user: {
      findUnique: jest.fn(({ where }: any) =>
        Promise.resolve(pick(users.find((u) => (where.id ? u.id === where.id : u.email === where.email)))),
      ),
      create: jest.fn(({ data }: any) => {
        const row = { id: `new-${users.length}`, googleId: null, ...data };
        users.push(row);
        return Promise.resolve({ ...row });
      }),
      update: jest.fn(({ where, data }: any) => {
        const row = users.find((u) => u.id === where.id);
        Object.assign(row, data);
        return Promise.resolve({ ...row });
      }),
    },
    organization: {
      findUnique: jest.fn().mockResolvedValue({ id: 'org-9', name: 'A社', slug: 'a', status: 'active', anthropicApiKeyEnc: null, ...org }),
      update: jest.fn(({ data }: any) => Promise.resolve({ id: 'org-9', status: 'active', ...org, ...data })),
    },
    organizationMember: {
      findUnique: jest.fn(({ where }: any) => {
        const row = members.find((m) => m.userId === where.organizationId_userId.userId);
        return Promise.resolve(row ? { ...row, user: users.find((u) => u.id === row.userId) } : null);
      }),
      findMany: jest.fn(() => Promise.resolve(members.map((m) => ({ ...m, user: users.find((u) => u.id === m.userId) })))),
      count: jest.fn(({ where }: any) =>
        Promise.resolve(members.filter((m) => m.role === where.role && m.userId !== where.userId?.not).length),
      ),
      upsert: jest.fn(({ where, create, update }: any) => {
        const row = members.find((m) => m.userId === where.organizationId_userId.userId);
        if (row) Object.assign(row, update);
        else members.push({ ...create });
        return Promise.resolve(row ?? create);
      }),
      update: jest.fn(({ where, data }: any) => {
        const row = members.find((m) => m.userId === where.organizationId_userId.userId);
        return Promise.resolve(Object.assign(row, data));
      }),
      delete: jest.fn(({ where }: any) => {
        members.splice(members.findIndex((m) => m.userId === where.organizationId_userId.userId), 1);
        return Promise.resolve({});
      }),
    },
  } as any;
}

const user = (id: string, over: any = {}) => ({
  id, email: `${id}@x.com`, name: id, password: 'hash', googleId: null, isSuperAdmin: false, ...over,
});

function makeCtrl(prisma: any) {
  return new OrganizationController(
    {} as any,
    {} as any,
    prisma,
    { encrypt: (v: string) => `enc:${v}` } as any,
    { hash: jest.fn(async (p: string) => `hashed:${p}`) } as any,
    {} as any,
  );
}

describe('OrganizationController メンバーのアカウント保護', () => {
  const admin = { id: 'admin', email: 'admin@x.com' } as any;
  const root = { id: 'root', email: 'root@x.com' } as any;
  const setup = () => {
    const users = [
      user('admin'),
      user('root', { isSuperAdmin: true }),
      user('claimed', { name: '本人の名前' }),
      user('google', { password: '', googleId: 'g-1' }),
      user('invited', { password: '' }),
      user('invited-super', { password: '', isSuperAdmin: true }),
    ];
    const members = [
      { userId: 'admin', role: 'OWNER' },
      { userId: 'claimed', role: 'MEMBER' },
      { userId: 'google', role: 'MEMBER' },
      { userId: 'invited', role: 'MEMBER' },
      { userId: 'invited-super', role: 'MEMBER' },
    ];
    const prisma = memoryPrisma(users, members);
    return { prisma, ctrl: makeCtrl(prisma), find: (id: string) => users.find((u) => u.id === id)! };
  };

  it('追加: ログイン済みアカウントは会社に加えるだけで、パスワードも氏名も変えない', async () => {
    const { ctrl, prisma, find } = setup();
    prisma.members.splice(1, 1); // claimed は別会社の人
    const out = await ctrl.addMember(admin, 'org-9', {
      email: 'claimed@x.com', name: '乗っ取り', password: 'attacker-pw', role: '一般ユーザー',
    });
    expect(find('claimed')).toMatchObject({ password: 'hash', name: '本人の名前' });
    expect(out).toMatchObject({ userId: 'claimed', role: 'MEMBER', name: '本人の名前', invited: false, existingAccount: true });
    expect(out.message).toContain('既存のアカウント');
  });

  it('追加: Google連携アカウントは招待中扱いにせず、パスワードも付けない', async () => {
    const { ctrl, find } = setup();
    const out = await ctrl.addMember(admin, 'org-9', { email: 'google@x.com', password: 'attacker-pw' });
    expect(find('google').password).toBe('');
    expect(out).toMatchObject({ invited: false, existingAccount: true });
  });

  it('追加: 招待中（未ログイン）のアカウントには初期パスワードを設定できる', async () => {
    const { ctrl, find } = setup();
    const out = await ctrl.addMember(admin, 'org-9', { email: 'invited@x.com', password: 'first-pass' });
    expect(find('invited').password).toBe('hashed:first-pass');
    expect(out).toMatchObject({ invited: false, existingAccount: false });
  });

  it.each(['claimed', 'google'])('変更: ログイン済み（%s）のパスワード・氏名は会社管理者には変えられない', async (id) => {
    const { ctrl, prisma } = setup();
    await expect(ctrl.updateMember(admin, 'org-9', id, { password: 'attacker-pw' })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(ctrl.updateMember(admin, 'org-9', id, { name: 'x' })).rejects.toBeInstanceOf(ForbiddenError);
    // ロールと同時に来ても、ロールだけ先に変わらない
    await expect(ctrl.updateMember(admin, 'org-9', id, { role: 'OWNER', password: 'attacker-pw' })).rejects.toBeInstanceOf(ForbiddenError);
    expect(prisma.members.find((m: any) => m.userId === id).role).toBe('MEMBER');
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('変更: ロールの変更はログイン済みでもできる', async () => {
    const { ctrl } = setup();
    await expect(ctrl.updateMember(admin, 'org-9', 'claimed', { role: 'ADMIN' })).resolves.toMatchObject({ role: 'ADMIN' });
  });

  it('変更: 招待中のアカウントには初期パスワードを設定できる', async () => {
    const { ctrl, find } = setup();
    await ctrl.updateMember(admin, 'org-9', 'invited', { password: 'first-pass', name: '新人' });
    expect(find('invited')).toMatchObject({ password: 'hashed:first-pass', name: '新人' });
  });

  it('全体管理者のアカウントは、未ログインでも会社管理者には変えられない', async () => {
    const { ctrl, find } = setup();
    await expect(ctrl.updateMember(admin, 'org-9', 'invited-super', { password: 'attacker-pw' })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(ctrl.addMember(admin, 'org-9', { email: 'invited-super@x.com', password: 'attacker-pw' })).rejects.toBeInstanceOf(ForbiddenError);
    expect(find('invited-super').password).toBe('');
  });

  it('SUPER_ADMIN_EMAILS の未登録メールに、会社管理者がパスワードを付けて作ることはできない', async () => {
    const prev = process.env.SUPER_ADMIN_EMAILS;
    process.env.SUPER_ADMIN_EMAILS = 'Boss@x.com';
    try {
      const { ctrl, prisma } = setup();
      await expect(ctrl.addMember(admin, 'org-9', { email: 'boss@x.com', password: 'attacker-pw' })).rejects.toBeInstanceOf(ForbiddenError);
      expect(prisma.user.create).not.toHaveBeenCalled();
      // パスワード無しの招待はできる
      await expect(ctrl.addMember(admin, 'org-9', { email: 'boss@x.com' })).resolves.toMatchObject({ invited: true });
    } finally {
      if (prev === undefined) delete process.env.SUPER_ADMIN_EMAILS;
      else process.env.SUPER_ADMIN_EMAILS = prev;
    }
  });

  it('全体管理者はログイン済みアカウントのパスワードも変えられる', async () => {
    const { ctrl, find } = setup();
    await ctrl.updateMember(root, 'org-9', 'claimed', { password: 'reset-by-root' });
    expect(find('claimed').password).toBe('hashed:reset-by-root');
  });

  it('一覧: 画面が出し分けできるよう、本登録済みか・この人が編集できるかを返す', async () => {
    const { ctrl } = setup();
    const byId = (rows: any[]) => Object.fromEntries(rows.map((r) => [r.userId, r]));
    const forAdmin = byId(await ctrl.getMembers(admin, 'org-9'));
    expect(forAdmin.claimed).toMatchObject({ claimed: true, accountEditable: false });
    expect(forAdmin.google).toMatchObject({ claimed: true, accountEditable: false });
    expect(forAdmin.invited).toMatchObject({ claimed: false, accountEditable: true });
    expect(forAdmin['invited-super']).toMatchObject({ claimed: false, accountEditable: false });
    expect(JSON.stringify(forAdmin)).not.toContain('hash');
    const forRoot = byId(await ctrl.getMembers(root, 'org-9'));
    expect(forRoot.claimed).toMatchObject({ accountEditable: true });
  });
});

describe('OrganizationController 最後の OWNER', () => {
  const admin = { id: 'admin', email: 'admin@x.com' } as any;
  const setup = (members: any[]) => {
    const prisma = memoryPrisma([user('admin'), user('second')], members);
    return { prisma, ctrl: makeCtrl(prisma) };
  };

  it('最後の OWNER は降格も削除もできない', async () => {
    const { ctrl, prisma } = setup([{ userId: 'admin', role: 'OWNER' }, { userId: 'second', role: 'ADMIN' }]);
    await expect(ctrl.updateMember(admin, 'org-9', 'admin', { role: 'MEMBER' })).rejects.toBeInstanceOf(ValidationError);
    await expect(ctrl.addMember(admin, 'org-9', { email: 'admin@x.com', role: 'MEMBER' })).rejects.toBeInstanceOf(ValidationError);
    await expect(ctrl.removeMember(admin, 'org-9', 'admin')).rejects.toBeInstanceOf(ValidationError);
    expect(prisma.members[0]).toEqual({ userId: 'admin', role: 'OWNER' });
  });

  it('ほかに OWNER がいれば降格できる。OWNER 以外の削除は止めない', async () => {
    const { ctrl, prisma } = setup([{ userId: 'admin', role: 'OWNER' }, { userId: 'second', role: 'OWNER' }]);
    await ctrl.updateMember(admin, 'org-9', 'second', { role: 'MEMBER' });
    await ctrl.removeMember(admin, 'org-9', 'second');
    expect(prisma.members).toEqual([{ userId: 'admin', role: 'OWNER' }]);
  });
});

describe('OrganizationController 会社設定', () => {
  const admin = { id: 'admin', email: 'admin@x.com' } as any;
  const root = { id: 'root', email: 'root@x.com' } as any;
  const setup = () => {
    const prisma = memoryPrisma([user('admin'), user('root', { isSuperAdmin: true })], [{ userId: 'admin', role: 'OWNER' }]);
    return { prisma, ctrl: makeCtrl(prisma) };
  };

  it('会社名とスラッグも返す', async () => {
    const { ctrl } = setup();
    await expect(ctrl.getSettings(admin, 'org-9')).resolves.toMatchObject({
      id: 'org-9', name: 'A社', slug: 'a', status: 'active', anthropicApiKeyConfigured: false,
    });
  });

  it('稼働/停止は全体管理者だけが変えられる', async () => {
    const { ctrl, prisma } = setup();
    await expect(ctrl.updateSettings(admin, 'org-9', { status: 'suspended' })).rejects.toBeInstanceOf(ForbiddenError);
    expect(prisma.organization.update).not.toHaveBeenCalled();
    await expect(ctrl.updateSettings(root, 'org-9', { status: 'suspended' })).resolves.toMatchObject({ status: 'suspended' });
  });

  it('会社管理者は会社のAPIキーを保存できる', async () => {
    const { ctrl } = setup();
    await expect(ctrl.updateSettings(admin, 'org-9', { anthropicApiKey: 'sk-ant' })).resolves.toMatchObject({
      anthropicApiKeyConfigured: true,
    });
  });
});

describe('OrganizationController member api-tokens', () => {
  const makeController = () => {
    const prisma = {
      user: { findUnique: jest.fn() },
      organizationMember: { findUnique: jest.fn() },
    } as any;
    const tokenSvc = {
      mint: jest.fn().mockResolvedValue({ id: 'tok-1', name: 'ipro', token: 'a.b.c', createdAt: new Date(0) }),
      listForOrgMember: jest.fn().mockResolvedValue([]),
      revokeForOrgMember: jest.fn().mockResolvedValue(undefined),
    };
    const ctrl = new OrganizationController(
      {} as any,
      {} as any,
      prisma,
      {} as any,
      {} as any,
      tokenSvc as any,
    );
    return { ctrl, prisma, tokenSvc };
  };

  // 管理者本人（admin-1 が org-9 の OWNER・super-admin でない）を模す共通セットアップ。
  const asAdmin = (prisma: any) => {
    prisma.user.findUnique.mockImplementation(({ where, select }: any) => {
      // assertCompanyAdmin の isSuperAdmin 照会
      if (select?.isSuperAdmin) return Promise.resolve({ isSuperAdmin: where.id === 'admin-1' ? false : false });
      return Promise.resolve(null);
    });
    prisma.organizationMember.findUnique.mockImplementation(({ where }: any) => {
      const uid = where.organizationId_userId.userId;
      if (uid === 'admin-1') return Promise.resolve({ role: 'OWNER' }); // 発行者は管理者
      if (uid === 'member-1') return Promise.resolve({ role: 'MEMBER' }); // 対象は会社メンバー
      return Promise.resolve(null); // それ以外は非メンバー
    });
  };

  const admin = { id: 'admin-1', email: '' } as any;

  it('非管理者は発行できない（403）', async () => {
    const { ctrl, prisma } = makeController();
    prisma.user.findUnique.mockResolvedValue({ isSuperAdmin: false });
    prisma.organizationMember.findUnique.mockResolvedValue({ role: 'MEMBER' }); // 呼び出し元が非管理者
    const notAdmin = { id: 'member-2', email: '' } as any;
    await expect(
      ctrl.issueMemberApiToken(notAdmin, 'org-9', 'member-1', { name: 'ipro' }),
    ).rejects.toBeDefined();
  });

  it('対象が会社メンバーでなければ拒否', async () => {
    const { ctrl, prisma } = makeController();
    asAdmin(prisma);
    // 対象 outsider は org-9 の非メンバー
    await expect(
      ctrl.issueMemberApiToken(admin, 'org-9', 'outsider', { name: 'ipro' }),
    ).rejects.toBeDefined();
  });

  it('対象が super-admin なら発行禁止', async () => {
    const { ctrl, prisma, tokenSvc } = makeController();
    asAdmin(prisma);
    // 対象 member-1 は org-9 のメンバーだが super-admin
    prisma.user.findUnique.mockImplementation(({ where, select }: any) => {
      if (select?.isSuperAdmin) return Promise.resolve({ isSuperAdmin: where.id === 'member-1' });
      return Promise.resolve(null);
    });
    await expect(
      ctrl.issueMemberApiToken(admin, 'org-9', 'member-1', { name: 'ipro' }),
    ).rejects.toBeDefined();
    expect(tokenSvc.mint).not.toHaveBeenCalled();
  });

  it('正常: scopeOrgId と issuedByUserId を付けて mint し、平文トークンを返す', async () => {
    const { ctrl, prisma, tokenSvc } = makeController();
    asAdmin(prisma);
    const out = await ctrl.issueMemberApiToken(admin, 'org-9', 'member-1', { name: 'ipro' });
    expect(tokenSvc.mint).toHaveBeenCalledWith('member-1', 'ipro', expect.any(Number), {
      scopeOrgId: 'org-9',
      issuedByUserId: 'admin-1',
    });
    expect(out.token).toBe('a.b.c');
  });

  it('失効: revokeForOrgMember に (対象, 会社, tokenId) を渡す', async () => {
    const { ctrl, prisma, tokenSvc } = makeController();
    asAdmin(prisma);
    await ctrl.revokeMemberApiToken(admin, 'org-9', 'member-1', 'tok-1');
    expect(tokenSvc.revokeForOrgMember).toHaveBeenCalledWith('member-1', 'org-9', 'tok-1');
  });
});
