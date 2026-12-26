import type { AddressInfo } from 'node:net';
import { INestApplication, Provider, Type, ValidationPipe } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { FakePrisma } from '../../infrastructure/services/fake-prisma.for-spec';
import { PrismaService } from '../../infrastructure/persistence/prisma/prisma.service';
import { ProjectAccessService } from '../../infrastructure/services/project-access.service';
import { DomainExceptionFilter } from '../filters/domain-exception.filter';
import { PrismaExceptionFilter } from '../filters/prisma-exception.filter';

/**
 * spec 用: コントローラーを本番と同じ入力検証・権限・エラー変換つきで立ち上げ、HTTP で呼ぶ。
 * ログインだけは `x-user` ヘッダーで代える。会社 A の案件 PJ に、編集できる人・閲覧だけの人がいる。
 */
export const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const PJ = uid(1);
export const OTHER_PJ = uid(2);
export const EDITOR = uid(11);
export const VIEWER = uid(12);
/** 別の会社の人 */
export const OUTSIDER = uid(13);

export function seedPeople(db: FakePrisma): void {
  db.seed('organization', { id: uid(91), name: '見本A社', slug: 'a' }, { id: uid(92), name: '見本B社', slug: 'b' });
  db.seed(
    'project',
    { id: PJ, organizationId: uid(91), name: 'A案件', slug: 'pa' },
    { id: OTHER_PJ, organizationId: uid(92), name: 'B案件', slug: 'pb' },
  );
  for (const [id, org] of [[EDITOR, uid(91)], [VIEWER, uid(91)], [OUTSIDER, uid(92)]]) {
    db.seed('user', { id, email: `${id}@example.com`, password: 'x' });
    db.seed('organizationMember', { organizationId: org, userId: id, role: 'MEMBER' });
  }
  db.seed(
    'projectMember',
    { projectId: PJ, userId: EDITOR, accessLevel: 'EDIT' },
    { projectId: PJ, userId: VIEWER, accessLevel: 'VIEW' },
  );
}

export interface ApiResponse {
  status: number;
  body: any;
  headers: Headers;
}

export interface TestApi {
  app: INestApplication;
  call(user: string, method: string, path: string, body?: unknown): Promise<ApiResponse>;
}

export async function startApi(
  db: FakePrisma,
  controllers: Type<unknown>[],
  providers: Provider[] = [],
): Promise<TestApi> {
  const moduleRef = await Test.createTestingModule({
    controllers,
    providers: [
      { provide: PrismaService, useValue: db },
      ProjectAccessService,
      { provide: APP_FILTER, useClass: DomainExceptionFilter },
      { provide: APP_FILTER, useClass: PrismaExceptionFilter },
      ...providers,
    ],
  }).compile();
  const app = moduleRef.createNestApplication();
  app.useLogger(false);
  app.use((req: any, _res: unknown, next: () => void) => {
    req.user = { id: req.headers['x-user'] };
    next();
  });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  await app.listen(0, '127.0.0.1');
  const { port } = app.getHttpServer().address() as AddressInfo;

  return {
    app,
    async call(user, method, path, body) {
      const isForm = body instanceof FormData;
      const res = await fetch(`http://127.0.0.1:${port}/${path}`, {
        method,
        headers: {
          'x-user': user,
          ...(body !== undefined && !isForm ? { 'content-type': 'application/json' } : {}),
        },
        body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
        redirect: 'manual',
      });
      const text = await res.text();
      const isJson = (res.headers.get('content-type') ?? '').includes('json');
      return { status: res.status, body: isJson && text ? JSON.parse(text) : text, headers: res.headers };
    },
  };
}
