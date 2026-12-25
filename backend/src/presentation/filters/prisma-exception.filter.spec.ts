import { Prisma } from '@prisma/client';
import { PrismaExceptionFilter, prismaErrorToResponse } from './prisma-exception.filter';

const known = (code: string, meta?: Record<string, unknown>) =>
  new Prisma.PrismaClientKnownRequestError('raw prisma message', {
    code,
    clientVersion: '5',
    meta,
  });

describe('prismaErrorToResponse', () => {
  it.each([
    ['P2002', { target: ['projectId', 'name'] }, 409, /すでに登録されています.*projectId, name/],
    ['P2003', { field_name: 'tasks_epicId_fkey (index)' }, 400, /epicId/],
    ['P2025', undefined, 404, /見つかりません/],
    ['P2000', { column_name: 'title' }, 400, /長すぎ.*title/],
    ['P2023', undefined, 400, /形式/],
  ])('%s を利用者が直せるエラーにする', (code, meta, status, message) => {
    const result = prismaErrorToResponse(known(code, meta));
    expect(result.status).toBe(status);
    expect(result.message).toMatch(message);
    expect(result.message).not.toContain('raw prisma message');
  });

  it('値の型や選択肢が違うときは、項目名つきの400にする', () => {
    const error = new Prisma.PrismaClientValidationError(
      'Invalid `prisma.gap.create()` invocation:\n\nInvalid value for argument `status`. Expected GapStatus.',
      { clientVersion: '5' },
    );
    expect(prismaErrorToResponse(error)).toMatchObject({
      status: 400,
      message: expect.stringMatching(/status.*GapStatus/),
    });
  });

  it('プログラム側の誤り（未知の引数・接続障害）は500のまま、内部情報を出さない', () => {
    const unknownArgument = new Prisma.PrismaClientValidationError(
      'Unknown argument `foo`. Available options are marked with ?.',
      { clientVersion: '5' },
    );
    for (const error of [unknownArgument, known('P1001'), known('P2010')]) {
      const result = prismaErrorToResponse(error);
      expect(result.status).toBe(500);
      expect(result.message).toBe('サーバーでエラーが発生しました');
    }
  });

  it('DomainExceptionFilter と同じ形の JSON を返す', () => {
    const json = jest.fn();
    const status = jest.fn(() => ({ json }));
    const host = { switchToHttp: () => ({ getResponse: () => ({ status }) }) };
    new PrismaExceptionFilter().catch(known('P2002'), host as never);
    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 409, code: 'ALREADY_EXISTS' }),
    );
  });
});
