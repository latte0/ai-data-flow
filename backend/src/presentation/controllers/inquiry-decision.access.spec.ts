// 確認事項・決定の記録の権限: 閲覧だけの人は直せない / 他の会社のデータは見えない。
import 'reflect-metadata';
import { ExecutionContext } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { FakePrisma } from '../../infrastructure/services/fake-prisma.for-spec';
import { DecisionService } from '../../infrastructure/services/decision.service';
import { InquiryService } from '../../infrastructure/services/inquiry.service';
import { ProjectAccessService } from '../../infrastructure/services/project-access.service';
import { ProjectAccessGuard } from '../guards/project-access.guard';
import { DecisionByIdController, DecisionController } from './decision.controller';
import { InquiryByIdController, InquiryController, InquiryListQueryDto } from './inquiry.controller';

const PJ = 'p1';

function setup() {
  const db = new FakePrisma();
  db.seed('organization', { id: 'o1', name: '架空商事', slug: 'o1' }, { id: 'o2', name: '別の会社', slug: 'o2' });
  db.seed(
    'project',
    { id: PJ, organizationId: 'o1', name: 'P', slug: 'p' },
    { id: 'p2', organizationId: 'o1', name: 'P2', slug: 'p2' },
  );
  for (const id of ['editor', 'viewer', 'outsider']) db.seed('user', { id, email: `${id}@example.com`, name: id, password: 'x' });
  db.seed(
    'organizationMember',
    { id: 'om1', organizationId: 'o1', userId: 'editor', role: 'MEMBER' },
    { id: 'om2', organizationId: 'o1', userId: 'viewer', role: 'MEMBER' },
    { id: 'om3', organizationId: 'o2', userId: 'outsider', role: 'OWNER' },
  );
  db.seed(
    'projectMember',
    { id: 'pm1', projectId: PJ, userId: 'editor', accessLevel: 'EDIT' },
    { id: 'pm2', projectId: PJ, userId: 'viewer', accessLevel: 'VIEW' },
  );
  db.seed('inquiry', { id: 'i1', projectId: PJ, title: '質問' });
  db.seed('decision', { id: 'd1', projectId: PJ, title: '決定' });
  const access = new ProjectAccessService(db as any);
  return {
    db,
    guard: new ProjectAccessGuard(access),
    inquiry: new InquiryByIdController(new InquiryService(db as any), access),
    decision: new DecisionByIdController(new DecisionService(db as any), access),
  };
}

const user = (id: string) => ({ id, email: `${id}@example.com` }) as any;

describe('1 件ずつの操作', () => {
  it('閲覧だけの人は見られるが、直せない・消せない', async () => {
    const { db, inquiry, decision } = setup();
    expect((await inquiry.get(user('viewer'), 'i1')).title).toBe('質問');
    expect((await decision.get(user('viewer'), 'd1')).title).toBe('決定');
    await expect(inquiry.update(user('viewer'), 'i1', { title: 'x' })).rejects.toThrow('edit access');
    await expect(inquiry.remove(user('viewer'), 'i1')).rejects.toThrow('edit access');
    await expect(decision.update(user('viewer'), 'd1', { title: 'x' })).rejects.toThrow('edit access');
    await expect(decision.remove(user('viewer'), 'd1')).rejects.toThrow('edit access');
    expect(db.row('inquiry', 'i1')!.title).toBe('質問');
    expect(db.row('decision', 'd1')!.title).toBe('決定');
  });

  it('他の会社の人には見えない', async () => {
    const { inquiry, decision } = setup();
    await expect(inquiry.get(user('outsider'), 'i1')).rejects.toThrow('do not have access');
    await expect(decision.get(user('outsider'), 'd1')).rejects.toThrow('do not have access');
    await expect(inquiry.update(user('outsider'), 'i1', { title: 'x' })).rejects.toThrow('edit access');
  });

  it('別のプロジェクト用の API キーでは触れない（発行した人の権限では判定しない）', async () => {
    const { inquiry, decision } = setup();
    const key = { ...user('editor'), apiKeyRole: 'GENERAL_USER', organizationId: 'o1', projectId: 'p2', projectIds: ['p2'] };
    await expect(inquiry.get(key, 'i1')).rejects.toThrow('do not have access');
    await expect(decision.remove(key, 'd1')).rejects.toThrow('edit access');
  });

  it('編集できる人は直せて消せる。無い番号は「見つかりません」', async () => {
    const { db, inquiry, decision } = setup();
    expect((await inquiry.update(user('editor'), 'i1', { title: '直した' })).title).toBe('直した');
    await decision.remove(user('editor'), 'd1');
    expect(db.rows('decision')).toHaveLength(0);
    await expect(inquiry.get(user('editor'), 'nai')).rejects.toThrow('not found');
  });
});

describe('プロジェクト単位の操作', () => {
  it.each([InquiryController, DecisionController])('%p は権限の確認を通る', (controller) => {
    expect(Reflect.getMetadata('__guards__', controller)).toContain(ProjectAccessGuard);
  });

  it('閲覧だけの人は一覧を見られるが追加できない。他の会社の人は一覧も見られない', async () => {
    const { guard } = setup();
    const can = (id: string, method: string) =>
      guard.canActivate({
        switchToHttp: () => ({ getRequest: () => ({ user: user(id), method, params: { projectId: PJ } }) }),
        getClass: () => InquiryController,
      } as unknown as ExecutionContext);
    expect(await can('viewer', 'GET')).toBe(true);
    await expect(can('viewer', 'POST')).rejects.toThrow('edit access');
    await expect(can('outsider', 'GET')).rejects.toThrow('do not have access');
    expect(await can('editor', 'POST')).toBe(true);
  });
});

describe('絞り込みの指定', () => {
  const parse = (raw: object) => {
    const dto = plainToInstance(InquiryListQueryDto, raw);
    return { dto, errors: validateSync(dto) };
  };

  it('カンマ区切りで複数を指定できる。知らない値は断る', () => {
    const { dto, errors } = parse({ kind: 'QUESTION,FEEDBACK', status: 'WAITING', overdue: 'true' });
    expect(errors).toHaveLength(0);
    expect(dto).toMatchObject({ kind: ['QUESTION', 'FEEDBACK'], status: ['WAITING'], overdue: true });
    expect(parse({ status: 'NANIKA' }).errors).toHaveLength(1);
  });
});
