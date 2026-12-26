import { describe, expect, it } from 'vitest';
import { feedbackSheet, inquirySheet, mailText, recipientsOf } from './inquiry-share';
import { guessColumns, toInquiryRows } from './inquiry-paste';
import { inquiry } from './inquiries.fixture';

describe('メールに貼る文', () => {
  const rows = [
    inquiry({ externalRef: 'Q-1', title: '締め時間はいつですか', body: '受注の締め時間を\n教えてください', reason: '出荷日の計算に使うため', assumption: '16時', dueDate: '2026-04-20' }),
    inquiry({ kind: 'DOCUMENT_REQUEST', title: '注文書の見本' }),
  ];

  it('宛名・種類ごとの見出し・理由・想定・期限が入る', () => {
    expect(mailText(rows, { department: '営業部', person: '山田' })).toBe(
      `営業部
山田様

いつもお世話になっております。
次の件について、ご確認をお願いいたします。

■ 教えていただきたいこと（1件）

1. 締め時間はいつですか（Q-1）
   受注の締め時間を
   教えてください
   ・お聞きする理由: 出荷日の計算に使うため
   ・こちらの想定: 16時
   ・ご回答の期限: 2026/4/20

■ いただきたい資料（1件）

2. 注文書の見本

お手数をおかけしますが、よろしくお願いいたします。`,
    );
  });

  it('社内だけの項目（優先度・確かさ・分類）は入れない', () => {
    const text = mailText([inquiry({ priority: 'HIGH', confidence: 'HYPOTHESIS', category: '社内メモ' })], { department: '', person: '' });
    expect(text).not.toMatch(/仮説|社内メモ|優先/);
    expect(text.startsWith('ご担当者様')).toBe(true);
  });

  it('送る相手は、まだ答えが要るものだけから作る。ご意見は入れない', () => {
    const list = recipientsOf([
      ...rows,
      inquiry({ person: '佐藤', status: 'ANSWERED' }),
      inquiry({ person: '鈴木', kind: 'FEEDBACK', status: 'DRAFT' }),
      inquiry({ department: null, person: null }),
    ]);
    expect(list.map((r) => [r.department, r.person, r.rows.length])).toEqual([['営業部', '山田', 2], ['', '', 1]]);
  });
});

describe('Excel の表', () => {
  it('一覧は、読み込み直しても同じ内容になる', () => {
    const row = inquiry({
      externalRef: 'Q-1', body: '本文', reason: '理由', assumption: '想定', category: '受注', priority: 'HIGH', dueDate: '2026-04-20', status: 'ANSWERED',
      answer: '16時', answeredAt: '2026-04-10', requirementCodes: ['REQ-1'], screenCodes: ['S-1', 'S-2'], confidence: 'HYPOTHESIS',
      source: { title: '質問表', date: '2026-04-01', place: '3行目' },
    });
    const sheet = inquirySheet([row]);
    const rows = [sheet.columns.map((c) => c.header), ...sheet.rows];
    const { headerRow, columns } = guessColumns(rows);
    const back = toInquiryRows(rows.slice(headerRow + 1), columns, { kind: 'FEEDBACK', existing: [], today: '2026-04-10' });
    expect(back.notes).toEqual([]);
    expect(back.rows).toEqual([
      {
        ref: 'Q-1', kind: 'QUESTION', title: row.title, body: '本文', reason: '理由', assumption: '想定', category: '受注',
        department: '営業部', person: '山田', priority: 'HIGH', dueDate: '2026-04-20', status: 'ANSWERED', answer: '16時', answeredAt: '2026-04-10',
        requirementCodes: ['REQ-1'], screenCodes: ['S-1', 'S-2'], confidence: 'HYPOTHESIS', source: { title: '質問表', date: '2026-04-01', place: '3行目' },
      },
    ]);
  });

  it('ご意見の対応表は、お客様に見せる項目だけ。見送りは理由を出す', () => {
    const sheet = feedbackSheet(
      [
        inquiry({ kind: 'FEEDBACK', title: '文字を大きく', status: 'DONE', response: '16pxにしました', category: '画面', assumption: '社内の想定', priority: 'LOW' }),
        inquiry({ kind: 'FEEDBACK', title: '音を鳴らす', body: '終わったら音が欲しい', status: 'DECLINED', declineReason: '事務所で使うため' }),
        inquiry({ title: '質問は入らない' }),
      ],
      { projectName: '受注システム', today: '2026-04-10' },
    );
    expect(sheet.heading).toEqual(['受注システム　ご意見・ご要望の対応表', '2026/4/10 現在　全 2 件（対応済 1 件・見送り 1 件）']);
    expect(sheet.columns.map((c) => c.header)).toEqual(['No.', 'ご意見・ご要望', 'いただいた方', '分類', '対応の状況', '対応の内容・見送りの理由', '画面']);
    expect(sheet.rows).toEqual([
      ['1', '文字を大きく', '営業部 山田', '画面', '対応済', '16pxにしました', ''],
      ['2', '音を鳴らす\n終わったら音が欲しい', '営業部 山田', '', '見送り', '事務所で使うため', ''],
    ]);
    expect(JSON.stringify(sheet)).not.toContain('社内の想定');
  });
});
