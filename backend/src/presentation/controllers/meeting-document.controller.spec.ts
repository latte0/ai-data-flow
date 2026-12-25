import { Prisma } from '@prisma/client';
import { MeetingDocumentByIdController } from './meeting-document.controller';

function setup() {
  const now = new Date();
  const row = {
    id: 'd1', projectId: 'p1', meetingId: 'm1', kind: 'GOOGLE_DOC', title: '',
    googleDocUrl: 'https://docs.google.com/document/d/old', fetchedContent: '旧本文',
    googleTabsJson: null, order: 0, createdAt: now, updatedAt: now,
  };
  const update = jest.fn(async (_args: any) => row);
  const c = new MeetingDocumentByIdController(
    { meetingDocument: { findUnique: async () => row, update } } as any,
    { assertPrincipalAccess: async () => undefined } as any,
    {} as any,
    {} as any,
  );
  const patch = async (dto: object) => {
    await c.patch({ id: 'u1' } as any, 'd1', dto);
    return update.mock.calls[0][0].data;
  };
  return { patch };
}

describe('MeetingDocumentByIdController.patch（Google の URL）', () => {
  it.each(['https://docs.google.com/document/d/new', null])(
    'URL が %s に変わると、前のファイルから取り込んだ本文とタブ構成を捨てる',
    async (googleDocUrl) => {
      expect(await setup().patch({ googleDocUrl })).toEqual({
        googleDocUrl,
        fetchedContent: null,
        fetchedTitle: null,
        fetchedMime: null,
        fetchedAt: null,
        googleTabsJson: Prisma.DbNull,
        googleTabsAt: null,
      });
    },
  );

  it('同じ URL を送り直しただけなら、取り込んだ本文を残す', async () => {
    const data = await setup().patch({ googleDocUrl: 'https://docs.google.com/document/d/old', title: 'x' });
    expect(data).toEqual({ googleDocUrl: 'https://docs.google.com/document/d/old', title: 'x' });
  });
});
