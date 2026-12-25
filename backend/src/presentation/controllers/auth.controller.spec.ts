import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { AuthController } from './auth.controller';
import { ChangePasswordRequestDto } from '../dto';
import { ForbiddenError } from '../../domain';

describe('AuthController アカウント変更（画面ログイン限定）', () => {
  const make = () => {
    const update = { execute: jest.fn().mockResolvedValue({ id: 'u1' }) };
    const change = { execute: jest.fn().mockResolvedValue(undefined) };
    const none = {} as any;
    return { ctl: new AuthController(none, none, none, update as any, none, change as any), update, change };
  };

  it.each([
    ['APIキー', { id: 'u1', email: '', apiKeyId: 'k', apiKeyRole: 'COMPANY_ADMIN', organizationId: 'o' }],
    ['ユーザー追従トークン', { id: 'u1', scopeOrgId: null }],
  ])('%s ではプロフィールもパスワードも変えられない', async (_l, user) => {
    const { ctl, update, change } = make();
    await expect(ctl.updateCurrentUser(user as any, { name: 'x' })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(ctl.changePassword(user as any, { newPassword: 'new-password' })).rejects.toBeInstanceOf(ForbiddenError);
    expect(update.execute).not.toHaveBeenCalled();
    expect(change.execute).not.toHaveBeenCalled();
  });

  it('画面ログインなら変更できる', async () => {
    const { ctl, change } = make();
    await expect(
      ctl.changePassword({ id: 'u1', email: 'a@b.co' }, { currentPassword: 'old', newPassword: 'new-password' }),
    ).resolves.toEqual({ success: true });
    expect(change.execute).toHaveBeenCalledWith({ userId: 'u1', currentPassword: 'old', newPassword: 'new-password' });
  });

  it('新しいパスワードは登録時と同じ8文字以上', async () => {
    const errors = (v: string) => validate(plainToInstance(ChangePasswordRequestDto, { newPassword: v }));
    expect(await errors('1234567')).toHaveLength(1);
    expect(await errors('12345678')).toHaveLength(0);
  });
});
