import { expect, it } from 'vitest';
import { parseAction, splitLines } from './meeting-lines';

it('議事録の自由文を、箇条書きの記号を外して 1 行ずつに分ける', () => {
  expect(splitLines('・締め時間は16時\n\n1. 返品は電話で受ける\n（2）見積は3日以内\n- [ ] 帳票を直す\n　― 続きの行\n2026年4月から始める\n---')).toEqual([
    { line: 1, text: '締め時間は16時' },
    { line: 3, text: '返品は電話で受ける' },
    { line: 4, text: '見積は3日以内' },
    { line: 5, text: '帳票を直す' },
    { line: 6, text: '続きの行' },
    { line: 7, text: '2026年4月から始める' },
  ]);
  expect(splitLines(null)).toEqual([]);
});

it('宿題の行から、担当と期限を読む', () => {
  const t = '2026-04-10';
  expect(parseAction('注文書の見本を送る（担当：山田、期限：4/20）', t)).toEqual({ title: '注文書の見本を送る', assignee: '山田', dueDate: '2026-04-20' });
  expect(parseAction('【担当:佐藤】帳票を直す 期限: 2026年5月1日', t)).toEqual({ title: '帳票を直す', assignee: '佐藤', dueDate: '2026-05-01' });
  expect(parseAction('在庫（倉庫A）を数える', t)).toEqual({ title: '在庫（倉庫A）を数える', assignee: '', dueDate: '' });
  expect(parseAction('送る（期限：来週）', t)).toEqual({ title: '送る（期限：来週）', assignee: '', dueDate: '' });
});
