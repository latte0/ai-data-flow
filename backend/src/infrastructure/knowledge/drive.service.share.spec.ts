import { generateKeyPairSync } from 'node:crypto';
import { DriveService } from './drive.service';

jest.mock('../services/url-safety', () => ({
  assertSafeOutboundUrl: async (url: string) => new URL(url),
}));

const { privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});
const SA_EMAIL = 'reader@example.iam.gserviceaccount.com';
const ENV = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_OAUTH_REDIRECT_URI', 'GOOGLE_SA_KEY_B64'];

/** readable: そのアクセストークンでファイルを読めるか。 */
function setup(opts: { oauth?: boolean; connected?: boolean; serviceAccount?: boolean; readable: string[] }) {
  for (const key of ENV) delete process.env[key];
  if (opts.oauth !== false) {
    process.env.GOOGLE_CLIENT_ID = 'id';
    process.env.GOOGLE_CLIENT_SECRET = 'secret';
    process.env.GOOGLE_OAUTH_REDIRECT_URI = 'https://example.com/cb';
  }
  if (opts.serviceAccount) {
    process.env.GOOGLE_SA_KEY_B64 = Buffer.from(
      JSON.stringify({ client_email: SA_EMAIL, private_key: privateKey }),
    ).toString('base64');
  }
  const used: string[] = [];
  global.fetch = jest.fn(async (url: string, init: RequestInit) => {
    if (String(url).startsWith('https://oauth2.googleapis.com/token')) {
      const grant = new URLSearchParams(String(init.body)).get('grant_type');
      const token = grant === 'refresh_token' ? 'user' : 'sa';
      return new Response(JSON.stringify({ access_token: token, expires_in: 3600 }));
    }
    const token = (init.headers as Record<string, string>).Authorization.replace('Bearer ', '');
    used.push(token);
    if (!opts.readable.includes(token)) return new Response('not found', { status: 404 });
    if (String(url).includes('fields=')) {
      return new Response(JSON.stringify({ name: '定例資料', mimeType: 'application/vnd.google-apps.presentation' }));
    }
    return new Response('slides');
  }) as never;
  const connection = opts.connected ? { email: 'user@example.com', refreshTokenEnc: 'x' } : null;
  const service = new DriveService(
    { driveConnection: { findFirst: async () => connection } } as never,
    { decrypt: () => 'refresh' } as never,
  );
  return { service, used };
}

afterAll(() => ENV.forEach((key) => delete process.env[key]));

describe('DriveService: サービスアカウントでの読み取り', () => {
  it('接続したアカウントで読めないファイルは、招待されたサービスアカウントで読む', async () => {
    const { service, used } = setup({ connected: true, serviceAccount: true, readable: ['sa'] });
    const file = await service.downloadFile('p1', 'f1', { allowServiceAccount: true });
    expect(file.filename).toBe('定例資料.pptx');
    expect(used).toEqual(['user', 'sa', 'sa']);
  });

  it('Google Drive を接続していなくても、サービスアカウントだけで読める', async () => {
    const { service } = setup({ oauth: false, serviceAccount: true, readable: ['sa'] });
    await expect(service.downloadFile('p1', 'f1', { allowServiceAccount: true })).resolves.toMatchObject({
      filename: '定例資料.pptx',
    });
  });

  it('許可していない呼び出し（ナレッジ取り込みなど）では、サービスアカウントを使わない', async () => {
    const { service, used } = setup({ connected: true, serviceAccount: true, readable: ['sa'] });
    await expect(service.downloadFile('p1', 'f1')).rejects.toThrow('404');
    expect(used).toEqual(['user']);
  });

  it('どちらでも読めなければ、共有されていないことが分かる失敗にする', async () => {
    const { service } = setup({ connected: false, serviceAccount: true, readable: [] });
    await expect(service.downloadFile('p1', 'f1', { allowServiceAccount: true })).rejects.toThrow('404');
  });
});

describe('DriveService.shareAccounts', () => {
  it('招待するアカウントを、サービスアカウントを先頭にして返す', async () => {
    const { service } = setup({ connected: true, serviceAccount: true, readable: [] });
    expect(await service.shareAccounts('p1')).toEqual([
      { kind: 'SERVICE_ACCOUNT', email: SA_EMAIL },
      { kind: 'CONNECTED_ACCOUNT', email: 'user@example.com' },
    ]);
  });

  it('どちらも無ければ空で返す', async () => {
    const { service } = setup({ readable: [] });
    expect(await service.shareAccounts('p1')).toEqual([]);
  });
});
