// 確認事項・ご意見を外に出すための形。メールに貼る文と、Excel の表。送信はしない。

import {
  INQUIRY_STATUSES, KIND_META, PRIORITY_META, statusLabel, type Inquiry, type InquiryKind,
} from '@/lib/inquiries';
import { PASTE_FIELDS, type PasteField } from '@/lib/inquiry-paste';
import { CONFIDENCE_LABELS, shortDate } from '@/lib/record-fields';
import type { SheetSpec } from '@/lib/xlsx-lite';

export interface Recipient {
  department: string;
  person: string;
}

const MAIL_SECTIONS: { kind: InquiryKind; heading: string; reason: string; due: string }[] = [
  { kind: 'QUESTION', heading: '教えていただきたいこと', reason: 'お聞きする理由', due: 'ご回答の期限' },
  { kind: 'DOCUMENT_REQUEST', heading: 'いただきたい資料', reason: '必要な理由', due: '期限' },
  { kind: 'DECISION_REQUEST', heading: '決めていただきたいこと', reason: '決めていただきたい理由', due: 'ご回答の期限' },
];

/** まだ答えが要るもの（ご意見は、こちらが対応するものなので入れない）。 */
export function needsReply(row: Inquiry): boolean {
  return row.kind !== 'FEEDBACK' && ['DRAFT', 'WAITING', 'PARTIAL'].includes(row.status);
}

/** 相手（部署と人）ごとにまとめる。並びは一覧のまま。 */
export function recipientsOf(rows: Inquiry[]): (Recipient & { key: string; rows: Inquiry[] })[] {
  const map = new Map<string, Recipient & { key: string; rows: Inquiry[] }>();
  for (const row of rows.filter(needsReply)) {
    const department = row.department ?? '';
    const person = row.person ?? row.stakeholder?.name ?? '';
    const key = `${department}\n${person}`;
    const hit = map.get(key) ?? { key, department, person, rows: [] };
    hit.rows.push(row);
    map.set(key, hit);
  }
  return Array.from(map.values());
}

/** メールに貼る文。優先度や確かさなど、社内だけの項目は入れない。 */
export function mailText(rows: Inquiry[], to: Recipient): string {
  const name = to.person ? (/(様|さん|先生)$/.test(to.person) ? to.person : `${to.person}様`) : 'ご担当者様';
  const lines = [to.department, name].filter(Boolean);
  lines.push('', 'いつもお世話になっております。', '次の件について、ご確認をお願いいたします。');
  let number = 0;
  for (const section of MAIL_SECTIONS) {
    const items = rows.filter((r) => r.kind === section.kind);
    if (items.length === 0) continue;
    lines.push('', `■ ${section.heading}（${items.length}件）`);
    for (const row of items) {
      number += 1;
      lines.push('', `${number}. ${row.title}${row.externalRef ? `（${row.externalRef}）` : ''}`);
      const indent = (text: string) => text.trim().split('\n').forEach((l) => lines.push(l.trim() ? `   ${l.trimEnd()}` : ''));
      if (row.body?.trim() && row.body.trim() !== row.title) indent(row.body);
      if (row.reason?.trim()) indent(`・${section.reason}: ${row.reason.trim()}`);
      if (row.assumption?.trim()) indent(`・こちらの想定: ${row.assumption.trim()}`);
      if (row.dueDate) indent(`・${section.due}: ${shortDate(row.dueDate)}`);
    }
  }
  lines.push('', 'お手数をおかけしますが、よろしくお願いいたします。');
  return lines.join('\n');
}

// ---- Excel -------------------------------------------------------------------

const SHEET_COLUMNS: [PasteField, number, (r: Inquiry) => string | null | undefined][] = [
  ['ref', 10, (r) => r.externalRef],
  ['kind', 14, (r) => KIND_META[r.kind].label],
  ['title', 40, (r) => r.title],
  ['body', 44, (r) => r.body],
  ['reason', 28, (r) => r.reason],
  ['assumption', 28, (r) => r.assumption],
  ['category', 12, (r) => r.category],
  ['department', 14, (r) => r.department],
  ['person', 12, (r) => r.person],
  ['priority', 8, (r) => PRIORITY_META[r.priority].label],
  ['dueDate', 12, (r) => shortDate(r.dueDate)],
  ['status', 11, (r) => statusLabel(r.status, r.kind)],
  ['answer', 44, (r) => r.answer],
  ['answeredAt', 12, (r) => shortDate(r.answeredAt)],
  ['response', 36, (r) => r.response],
  ['declineReason', 28, (r) => r.declineReason],
  ['meetingTitle', 20, (r) => r.meeting?.title],
  ['requirementCodes', 14, (r) => r.requirementCodes.join('、')],
  ['screenCodes', 14, (r) => r.screenCodes.join('、')],
  ['confidence', 10, (r) => r.confidence && CONFIDENCE_LABELS[r.confidence]],
  ['sourceTitle', 20, (r) => r.source?.title],
  ['sourceDate', 14, (r) => r.source?.date],
  ['sourcePlace', 14, (r) => r.source?.place],
];

/** 全部の項目の一覧。直して「まとめて追加」に戻すこともできる。 */
export function inquirySheet(rows: Inquiry[]): SheetSpec {
  return {
    name: '確認事項・ご意見',
    columns: SHEET_COLUMNS.map(([field, width]) => ({ header: PASTE_FIELDS[field].label, width })),
    rows: rows.map((r) => SHEET_COLUMNS.map(([, , get]) => get(r) || '')),
  };
}

/** お客様に見せる、ご意見の対応表。社内だけの項目（想定・優先度・確かさ）は入れない。 */
export function feedbackSheet(rows: Inquiry[], { projectName, today }: { projectName: string; today: string }): SheetSpec {
  const items = rows.filter((r) => r.kind === 'FEEDBACK');
  const counts = INQUIRY_STATUSES.flatMap((s) => {
    const n = items.filter((r) => r.status === s).length;
    return n > 0 ? [`${statusLabel(s, 'FEEDBACK')} ${n} 件`] : [];
  });
  return {
    name: 'ご意見の対応表',
    heading: [
      [projectName, 'ご意見・ご要望の対応表'].filter(Boolean).join('　'),
      `${shortDate(today)} 現在　全 ${items.length} 件${counts.length > 0 ? `（${counts.join('・')}）` : ''}`,
    ],
    columns: [
      { header: 'No.', width: 8 },
      { header: 'ご意見・ご要望', width: 52 },
      { header: 'いただいた方', width: 18 },
      { header: '分類', width: 14 },
      { header: '対応の状況', width: 12 },
      { header: '対応の内容・見送りの理由', width: 52 },
      { header: '画面', width: 12 },
    ],
    rows: items.map((r, i) => [
      r.externalRef ?? String(i + 1),
      [r.title, r.body?.trim()].filter(Boolean).join('\n'),
      [r.department, r.person].filter(Boolean).join(' '),
      r.category ?? '',
      statusLabel(r.status, r.kind),
      (r.status === 'DECLINED' ? [r.declineReason, r.response] : [r.response]).filter(Boolean).join('\n'),
      r.screenCodes.join('、'),
    ]),
  };
}
