import { UserSettingsController } from './user-settings.controller';
import { ForbiddenError } from '../../domain';

describe('UserSettingsController の個人APIキー', () => {
  const make = () => {
    const prisma = {
      userSetting: {
        findUnique: jest.fn().mockResolvedValue({ id: 's', userId: 'u1', settings: {} }),
        update: jest.fn(({ data }: any) => Promise.resolve({ id: 's', userId: 'u1', settings: {}, ...data })),
      },
    } as any;
    const crypto = { encrypt: jest.fn((v: string) => `ENC(${v})`) } as any;
    return { prisma, ctl: new UserSettingsController(prisma, crypto) };
  };
  const login = { id: 'u1', email: 'a@b.co' } as any;

  it('暗号化して保存する（平文を DB に置かない）', async () => {
    const { ctl, prisma } = make();
    const out = await ctl.updateApiKeys(login, { anthropicApiKey: 'sk-ant-secret', openaiApiKey: 'sk-openai' });
    const { data } = prisma.userSetting.update.mock.calls[0][0];
    expect(data.anthropicApiKey).toBe('enc:v1:ENC(sk-ant-secret)');
    expect(data.openaiApiKey).toBe('enc:v1:ENC(sk-openai)');
    expect(out).toMatchObject({ hasAnthropicApiKey: true, hasOpenaiApiKey: true });
  });

  it('空文字は削除', async () => {
    const { ctl, prisma } = make();
    await ctl.updateApiKeys(login, { anthropicApiKey: '' });
    expect(prisma.userSetting.update.mock.calls[0][0].data).toEqual({ anthropicApiKey: null });
  });

  it('APIキー・トークンからは変更できない', async () => {
    const { ctl, prisma } = make();
    await expect(
      ctl.updateApiKeys({ id: 'u1', scopeOrgId: 'o1' } as any, { anthropicApiKey: 'x' }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(prisma.userSetting.update).not.toHaveBeenCalled();
  });
});
