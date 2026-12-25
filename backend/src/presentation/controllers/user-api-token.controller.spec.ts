import { UserApiTokenController } from './user-api-token.controller';
import { ForbiddenError } from '../../domain';

describe('UserApiTokenController', () => {
  const user = { id: 'user-1', email: 'a@b.c' } as any;
  const svc = {
    mint: jest.fn().mockResolvedValue({ id: 'tok-1', name: 'ipro', token: 'jwt.here.sig', createdAt: new Date(0) }),
    list: jest.fn().mockResolvedValue([{ id: 'tok-1', name: 'ipro', lastUsedAt: null, createdAt: new Date(0) }]),
    revoke: jest.fn().mockResolvedValue(undefined),
  } as any;
  const ctl = new UserApiTokenController(svc);

  it('create: 自分(user.id)名義で mint し、平文トークンを1回返す', async () => {
    const out = await ctl.create(user, { name: 'ipro' } as any);
    expect(svc.mint).toHaveBeenCalledWith('user-1', 'ipro', expect.any(Number));
    expect(out.token).toBe('jwt.here.sig');
  });

  it('list: 自分のトークンだけ（平文なし）', async () => {
    const out = await ctl.list(user);
    expect(svc.list).toHaveBeenCalledWith('user-1');
    expect(JSON.stringify(out)).not.toContain('token');
  });

  it('revoke: 自分(user.id)スコープで失効', async () => {
    const out = await ctl.revoke(user, 'tok-1');
    expect(svc.revoke).toHaveBeenCalledWith('user-1', 'tok-1');
    expect(out).toEqual({ success: true });
  });

  it.each([
    ['APIキー', { id: 'user-1', email: '', apiKeyId: 'k1', apiKeyRole: 'GENERAL_USER', organizationId: 'org-1' }],
    ['会社スコープトークン', { id: 'user-1', scopeOrgId: 'org-1' }],
    ['スコープ無しトークン', { id: 'user-1', scopeOrgId: null }],
  ])('%s では発行・一覧・失効できない（範囲の広いトークンへの作り替え防止）', async (_label, principal) => {
    jest.clearAllMocks();
    await expect(ctl.create(principal as any, { name: 'x' } as any)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(ctl.list(principal as any)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(ctl.revoke(principal as any, 'tok-1')).rejects.toBeInstanceOf(ForbiddenError);
    expect(svc.mint).not.toHaveBeenCalled();
    expect(svc.revoke).not.toHaveBeenCalled();
  });
});
