import { ScreenshotImportService } from './screenshot-import.service';

describe('ScreenshotImportService 再取り込み', () => {
  const connection = {
    id: 'c1',
    projectId: 'p1',
    repoFullName: 'org/repo',
    branch: 'main',
    tokenEnc: 'enc',
  };
  const setup = (existing: any[]) => {
    const pageScreenshot = {
      findMany: async () => existing,
      create: jest.fn(async () => undefined),
      update: jest.fn(async (_: any) => undefined),
      deleteMany: jest.fn(async () => undefined),
    };
    const service = new ScreenshotImportService(
      { pageScreenshot } as any,
      { decrypt: () => 'token' } as any,
      {
        listImageFiles: async () => [{ path: 'docs/screenshots/orders/list/empty.png', sha: 'new' }],
        fetchBlobBytes: async () => Buffer.from('png'),
      } as any,
      { save: async () => ({ url: 'https://blob/new' }) } as any,
    );
    return { service, pageScreenshot };
  };

  it('画像だけ差し替え、画面で直したページ・キャプションは上書きしない', async () => {
    const { service, pageScreenshot } = setup([
      {
        id: 's1',
        connectionId: 'c1',
        filePath: 'docs/screenshots/orders/list/empty.png',
        fileSha: 'old',
        slug: '/orders',
        caption: '受注一覧（0件）',
      },
    ]);
    expect(await service.importForConnection(connection)).toMatchObject({ updated: 1, imported: 0 });
    const { data } = pageScreenshot.update.mock.calls[0][0];
    expect(data).toMatchObject({ fileSha: 'new', blobUrl: 'https://blob/new' });
    expect(data).not.toHaveProperty('slug');
    expect(data).not.toHaveProperty('caption');
  });

  it('初めての画像は、パスからページとキャプションを付ける', async () => {
    const { service, pageScreenshot } = setup([]);
    await service.importForConnection(connection);
    expect(pageScreenshot.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ slug: '/orders/list', caption: 'empty' }),
    });
  });
});
