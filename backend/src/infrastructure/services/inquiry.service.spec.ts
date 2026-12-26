import { FakePrisma } from './fake-prisma.for-spec';
import { InquiryService } from './inquiry.service';
import { parseJstDay } from '../../domain';

const PJ = 'p1';
const OTHER = 'p2';
const TODAY = '2026-07-10';

function setup() {
  const db = new FakePrisma();
  db.seed('organization', { id: 'o1', name: '架空商事', slug: 'o1' });
  db.seed(
    'project',
    { id: PJ, organizationId: 'o1', name: 'P', slug: 'p' },
    { id: OTHER, organizationId: 'o1', name: 'Q', slug: 'q' },
  );
  db.seed('stakeholder', { id: 's1', projectId: PJ, name: '山田 太郎' }, { id: 's2', projectId: OTHER, name: '他社' });
  db.seed(
    'meetingOccurrence',
    { id: 'm1', projectId: PJ, title: '第3回 定例会議' },
    { id: 'm2', projectId: OTHER, title: 'よその会議' },
  );
  const svc = new InquiryService(db as any);
  jest.spyOn(svc as any, 'today').mockReturnValue(parseJstDay(TODAY));
  return { db, svc };
}

describe('InquiryService', () => {
  it('作ると既定値が入り、日付は YYYY-MM-DD で返る。並び順は最後になる', async () => {
    const { svc } = setup();
    await svc.create(PJ, { title: '先にある質問', order: 7 });
    const row = await svc.create(PJ, {
      kind: 'QUESTION',
      title: '  締め時間後の注文の扱い  ',
      dueDate: '2026-07-20',
      stakeholderId: 's1',
      meetingOccurrenceId: 'm1',
      requirementCodes: [' REQ-001 ', 'REQ-001', ''],
      source: '業務ヒアリング資料',
    });
    expect(row).toMatchObject({
      projectId: PJ,
      title: '締め時間後の注文の扱い',
      status: 'DRAFT',
      priority: 'MEDIUM',
      dueDate: '2026-07-20',
      stakeholder: { id: 's1', name: '山田 太郎' },
      meeting: { id: 'm1', title: '第3回 定例会議' },
      requirementCodes: ['REQ-001'],
      screenCodes: [],
      source: { title: '業務ヒアリング資料' },
      confidence: null,
      order: 8,
      decisions: [],
    });
  });

  it('題名が空なら断る', async () => {
    const { svc } = setup();
    await expect(svc.create(PJ, { title: '  ' })).rejects.toThrow('題名');
  });

  it('ほかのプロジェクトのステークホルダー・会議とは結べない', async () => {
    const { svc } = setup();
    await expect(svc.create(PJ, { title: 'x', stakeholderId: 's2' })).rejects.toThrow('not found');
    await expect(svc.create(PJ, { title: 'x', meetingOccurrenceId: 'm2' })).rejects.toThrow('not found');
    const row = await svc.create(PJ, { title: 'x' });
    await expect(svc.update(row.id, { stakeholderId: 's2' })).rejects.toThrow('not found');
  });

  it('回答待ちに回答を書くと「回答あり」になり、回答日が入る', async () => {
    const { svc } = setup();
    const { id } = await svc.create(PJ, { title: 'x', status: 'WAITING' });
    expect(await svc.update(id, { answer: '翌日の扱いでよい' })).toMatchObject({
      answer: '翌日の扱いでよい',
      status: 'ANSWERED',
      answeredAt: TODAY,
    });
    // 書き直しても、最初に決まった状態と回答日は動かさない
    await svc.update(id, { status: 'NOT_NEEDED', answeredAt: '2026-07-01' });
    expect(await svc.update(id, { answer: '訂正' })).toMatchObject({ status: 'NOT_NEEDED', answeredAt: '2026-07-01' });
  });

  it('状態を「回答あり」にすると回答日が入り、間違えて戻すと消える', async () => {
    const { svc } = setup();
    const { id } = await svc.create(PJ, { title: 'x', status: 'WAITING' });
    expect((await svc.update(id, { status: 'ANSWERED' })).answeredAt).toBe(TODAY);
    expect((await svc.update(id, { status: 'WAITING' })).answeredAt).toBeNull();
    // 回答の中身があるときは、日付も残す
    await svc.update(id, { answer: 'はい' });
    expect((await svc.update(id, { status: 'WAITING' })).answeredAt).toBe(TODAY);
  });

  it('ご意見は、回答を書いても状態を変えない（対応の状態で追うため）', async () => {
    const { svc } = setup();
    const { id } = await svc.create(PJ, { kind: 'FEEDBACK', title: '文字を大きく' });
    expect((await svc.update(id, { answer: 'メモ' })).status).toBe('DRAFT');
  });

  it('null を送った項目だけ空にし、送らない項目は残す', async () => {
    const { svc } = setup();
    const { id } = await svc.create(PJ, { title: 'x', body: '本文', reason: '理由', source: { title: 'A', place: '3ページ' } });
    expect(await svc.update(id, { body: null })).toMatchObject({ body: null, reason: '理由', source: { title: 'A', place: '3ページ' } });
    expect((await svc.update(id, { source: null })).source).toBeNull();
  });

  it('一覧は自分のプロジェクトだけを、並び順で返す', async () => {
    const { svc } = setup();
    await svc.create(PJ, { title: 'b', order: 2 });
    await svc.create(PJ, { title: 'a', order: 1 });
    await svc.create(OTHER, { title: 'z' });
    expect((await svc.list(PJ, {})).map((r) => r.title)).toEqual(['a', 'b']);
  });

  it('種類・状態・優先度・期限切れで絞れる', async () => {
    const { svc } = setup();
    await svc.create(PJ, { title: '期限切れ', status: 'WAITING', dueDate: '2026-07-09' });
    await svc.create(PJ, { title: '今日まで', status: 'WAITING', dueDate: TODAY });
    await svc.create(PJ, { title: '回答ずみ', status: 'ANSWERED', dueDate: '2026-07-01' });
    await svc.create(PJ, { title: '意見', kind: 'FEEDBACK', priority: 'HIGH' });
    const titles = async (q: any) => (await svc.list(PJ, q)).map((r) => r.title);
    expect(await titles({ kind: ['FEEDBACK'] })).toEqual(['意見']);
    expect(await titles({ status: ['WAITING', 'ANSWERED'] })).toEqual(['期限切れ', '今日まで', '回答ずみ']);
    expect(await titles({ priority: ['HIGH'] })).toEqual(['意見']);
  });

  it('期限切れは「まだ終わっていない・期限が昨日まで」、検索は本文や回答も見る', async () => {
    const db = { inquiry: { findMany: jest.fn(async () => []) } };
    const svc = new InquiryService(db as any);
    jest.spyOn(svc as any, 'today').mockReturnValue(parseJstDay(TODAY));
    await svc.list(PJ, { overdue: true, q: ' 締め ', department: '営業部', person: '山田' });
    const { where } = (db.inquiry.findMany.mock.calls as any)[0][0];
    expect(where).toMatchObject({ projectId: PJ, department: '営業部', person: '山田' });
    expect(where.AND).toContainEqual({
      dueDate: { lt: parseJstDay(TODAY) },
      status: { in: ['DRAFT', 'WAITING', 'IN_PROGRESS', 'PARTIAL'] },
    });
    const or = where.AND.find((c: any) => c.OR).OR;
    expect(or).toContainEqual({ answer: { contains: '締め', mode: 'insensitive' } });
    expect(or).toContainEqual({ externalRef: { contains: '締め', mode: 'insensitive' } });
  });
});
