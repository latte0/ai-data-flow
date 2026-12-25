import { ForbiddenError } from '../../domain';
import { assertInteractiveLogin, isInteractiveLogin } from './interactive-login';

describe('assertInteractiveLogin', () => {
  it('画面ログイン（JWT）は通す', () => {
    expect(isInteractiveLogin({ id: 'u1', email: 'a@b.c' })).toBe(true);
    expect(() => assertInteractiveLogin({ id: 'u1', email: 'a@b.c' })).not.toThrow();
  });

  it('APIキーは拒否する（会社が紐付かない旧キーも）', () => {
    const key = { id: 'u1', email: '', apiKeyId: 'k1', apiKeyRole: 'COMPANY_ADMIN', organizationId: 'o1' } as any;
    const legacy = { id: 'u1', email: '', apiKeyId: 'k1', apiKeyRole: 'GENERAL_USER', organizationId: null } as any;
    expect(() => assertInteractiveLogin(key)).toThrow(ForbiddenError);
    expect(() => assertInteractiveLogin(legacy)).toThrow(ForbiddenError);
  });

  it('ユーザー追従トークンは会社スコープの有無によらず拒否する', () => {
    // JwtAuthGuard は scopeOrgId を必ず載せる（スコープ無しは null）
    expect(() => assertInteractiveLogin({ id: 'u1', scopeOrgId: null } as any)).toThrow(ForbiddenError);
    expect(() => assertInteractiveLogin({ id: 'u1', scopeOrgId: 'o1' } as any)).toThrow(ForbiddenError);
  });
});
