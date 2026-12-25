import { ChangePasswordUseCase } from './change-password.use-case';
import { User, ValidationError } from '../../../domain';

describe('ChangePasswordUseCase', () => {
  const make = (password: string, googleId: string | null = null) => {
    const user = User.reconstruct({
      id: 'u1', email: 'a@b.co', password, name: null, avatarUrl: null, googleId,
      createdAt: new Date(0), updatedAt: new Date(0),
    });
    const repo = { findById: jest.fn().mockResolvedValue(user), save: jest.fn().mockResolvedValue(undefined) } as any;
    const hasher = {
      hash: jest.fn(async (p: string) => `h:${p}`),
      compare: jest.fn(async (p: string, h: string) => h === `h:${p}`),
    } as any;
    return { user, repo, useCase: new ChangePasswordUseCase(repo, hasher) };
  };

  it('現在のパスワードが合っていれば変更する', async () => {
    const { user, repo, useCase } = make('h:old-password');
    await useCase.execute({ userId: 'u1', currentPassword: 'old-password', newPassword: 'new-password' });
    expect(user.password).toBe('h:new-password');
    expect(repo.save).toHaveBeenCalledWith(user);
  });

  it.each([undefined, '', 'wrong'])('現在のパスワードが %p なら変更しない', async (currentPassword) => {
    const { user, repo, useCase } = make('h:old-password');
    // 401 にすると画面が「ログイン切れ」と扱うため、入力エラー(400)で返す
    await expect(
      useCase.execute({ userId: 'u1', currentPassword, newPassword: 'new-password' }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(user.password).toBe('h:old-password');
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('Google連携だけのアカウントは、現在のパスワード無しで新しく設定できる', async () => {
    const { user, useCase } = make('', 'g-1');
    await useCase.execute({ userId: 'u1', newPassword: 'new-password' });
    expect(user.password).toBe('h:new-password');
  });
});
