import { CryptoService } from './crypto.service';
import { openUserSecret, sealUserSecret } from './user-secret';
import { CompanyKeyService } from './company-key.service';

describe('個人APIキーの暗号化', () => {
  const crypto = new CryptoService();

  it('暗号化して保存した値を元に戻せる', () => {
    const stored = sealUserSecret(crypto, 'sk-ant-secret');
    expect(stored).not.toContain('sk-ant-secret');
    expect(openUserSecret(crypto, stored)).toBe('sk-ant-secret');
  });

  it('以前に平文で保存された値もそのまま読める', () => {
    expect(openUserSecret(crypto, 'sk-ant-old-plaintext')).toBe('sk-ant-old-plaintext');
  });

  it('未設定と、復号できない値は null（暗号文をキーとして使わない）', () => {
    expect(openUserSecret(crypto, null)).toBeNull();
    expect(openUserSecret(crypto, 'enc:v1:AAAA')).toBeNull();
  });
});

describe('CompanyKeyService の個人キー', () => {
  const crypto = new CryptoService();
  const make = (stored: string | null, project: any = { organizationId: 'o1' }) =>
    new CompanyKeyService(
      {
        organization: { findUnique: jest.fn().mockResolvedValue({ anthropicApiKeyEnc: null }) },
        project: { findUnique: jest.fn().mockResolvedValue(project) },
        userSetting: { findUnique: jest.fn().mockResolvedValue({ anthropicApiKey: stored }) },
      } as any,
      crypto,
    );

  it('暗号化済み・旧平文のどちらも、使える形で返す', async () => {
    await expect(make(sealUserSecret(crypto, 'sk-new')).resolveForOrg('o1', 'u1')).resolves.toBe('sk-new');
    await expect(make('sk-old').resolveForOrg('o1', 'u1')).resolves.toBe('sk-old');
    await expect(make(sealUserSecret(crypto, 'sk-new'), null).resolveForProject('p', 'u1')).resolves.toBe('sk-new');
  });
});
