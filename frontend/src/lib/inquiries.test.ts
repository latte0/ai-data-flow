import { describe, expect, it } from 'vitest';
import {
  EMPTY_FILTER, countBy, inlineField, isOverdue, matchesFilter, statusLabel, statusOptions, type Inquiry,
} from './inquiries';
import { inquiry } from './inquiries.fixture';
import { decisionChain, matchesDecision, type Decision } from './decisions';
import { parseCodes, shortDate, sourceText } from './record-fields';

const TODAY = '2026-04-10';

describe('状態', () => {
  it('種類ごとに選べる状態が違う。選択肢に無い今の状態は残す', () => {
    expect(statusOptions('QUESTION')).toEqual(['DRAFT', 'WAITING', 'ANSWERED', 'NOT_NEEDED']);
    expect(statusOptions('FEEDBACK')).toEqual(['DRAFT', 'IN_PROGRESS', 'PARTIAL', 'DONE', 'DECLINED', 'NOT_NEEDED']);
    expect(statusOptions('QUESTION', 'DONE')[0]).toBe('DONE');
  });

  it('ご意見の最初の状態は「未対応」と呼ぶ', () => {
    expect(statusLabel('DRAFT', 'QUESTION')).toBe('未送付');
    expect(statusLabel('DRAFT', 'FEEDBACK')).toBe('未対応');
  });

  it('一覧で書く欄は、質問なら回答、ご意見なら対応の内容、見送りなら理由', () => {
    expect(inlineField(inquiry())).toBe('answer');
    expect(inlineField(inquiry({ kind: 'FEEDBACK', status: 'IN_PROGRESS' }))).toBe('response');
    expect(inlineField(inquiry({ kind: 'FEEDBACK', status: 'DECLINED' }))).toBe('declineReason');
  });

  it('期限切れは、終わっていないものだけ。当日は期限内', () => {
    expect(isOverdue(inquiry({ dueDate: '2026-04-09' }), TODAY)).toBe(true);
    expect(isOverdue(inquiry({ dueDate: TODAY }), TODAY)).toBe(false);
    expect(isOverdue(inquiry({ dueDate: '2026-04-09', status: 'ANSWERED' }), TODAY)).toBe(false);
    expect(isOverdue(inquiry(), TODAY)).toBe(false);
  });
});

describe('絞り込みと件数', () => {
  const match = (over: Partial<Inquiry>, f: object) => matchesFilter(inquiry(over), { ...EMPTY_FILTER, ...f }, TODAY);

  it('種類・状態・優先度・部署・人・期限切れで絞る。部署が空のものも選べる', () => {
    expect(match({}, {})).toBe(true);
    expect(match({}, { kind: 'FEEDBACK' })).toBe(false);
    expect(match({}, { status: 'WAITING', priority: 'MEDIUM', department: '営業部', person: '山田' })).toBe(true);
    expect(match({ department: null }, { department: '' })).toBe(true);
    expect(match({}, { department: '' })).toBe(false);
    expect(match({ dueDate: '2026-04-01' }, { overdue: true })).toBe(true);
  });

  it('検索は、全角・半角と大文字・小文字の違いを気にせず、すべての言葉を含むものを出す', () => {
    const row = { answer: 'ＦＡＸで届きます', requirementCodes: ['REQ-001'] };
    expect(match(row, { q: 'fax　req-001' })).toBe(true);
    expect(match(row, { q: 'fax 電話' })).toBe(false);
  });

  it('件数は、終わっていないものが多い順', () => {
    const rows = [
      inquiry({ department: 'A', status: 'ANSWERED' }), inquiry({ department: 'A', status: 'ANSWERED' }), inquiry({ department: 'B' }),
    ];
    expect(countBy(rows, (r) => r.department)).toEqual([
      { key: 'B', total: 1, open: 1 },
      { key: 'A', total: 2, open: 0 },
    ]);
  });
});

describe('決定のつながり', () => {
  const d = (id: string, supersedesId: string | null, over = {}) =>
    ({ id, title: id, supersedesId, status: 'ACTIVE', requirementCodes: [], screenCodes: [], ...over }) as unknown as Decision;

  it('古い順に並べる。どこから見ても同じ並び', () => {
    const rows = [d('c', 'b'), d('a', null), d('b', 'a'), d('x', null)];
    for (const id of ['a', 'b', 'c']) expect(decisionChain(rows, id).map((r) => r.id)).toEqual(['a', 'b', 'c']);
  });

  it('つながりが輪になっていても止まる', () => {
    expect(decisionChain([d('a', 'b'), d('b', 'a')], 'a')).toHaveLength(2);
  });

  it('状態と言葉で絞る', () => {
    expect(matchesDecision(d('a', null, { reason: '出荷に間に合わない' }), 'ACTIVE', '出荷')).toBe(true);
    expect(matchesDecision(d('a', null), 'TENTATIVE', '')).toBe(false);
  });
});

it('番号・日付・出どころの文字', () => {
  expect(parseCodes('REQ-1、REQ-2, REQ-1')).toEqual(['REQ-1', 'REQ-2']);
  expect(shortDate('2026-04-05')).toBe('2026/4/5');
  expect(shortDate(null)).toBe('');
  expect(sourceText({ title: '質問表', place: '3行目' })).toBe('質問表 3行目');
});
