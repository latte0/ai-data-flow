// 議事録の「決定事項」「ネクストアクション」（自由文）を 1 行ずつに分ける。

import { parseDay } from '@/lib/inquiry-paste';

export interface TextLine {
  /** もとの文の何行目か（1 から） */
  line: number;
  text: string;
}

// 箇条書きの記号・番号・チェック欄。「2026年」「16.5時間」のような数字は外さない。
const BULLET = /^(?:[\s\-*・●○■□◆◇▪•→⇒―–—]+|\[[ xX]?\]|[（(]\d{1,2}[）)]|\d{1,2}(?:[)）]|[.．](?!\d))|[①-⑳])\s*/;

export function splitLines(text: string | null | undefined): TextLine[] {
  return (text ?? '').split('\n').flatMap((raw, i) => {
    let t = raw.trim();
    for (let next = t.replace(BULLET, ''); next !== t; next = t.replace(BULLET, '')) t = next;
    return t ? [{ line: i + 1, text: t }] : [];
  });
}

export interface ActionLine {
  title: string;
  assignee: string;
  dueDate: string;
}

/** 「担当：」「期限：」と書かれたものだけを読む。読めない期限は題名に残す。 */
export function parseAction(text: string, today: string): ActionLine {
  let title = text;
  let assignee = '';
  let dueDate = '';
  const who = /担当者?\s*[:：]\s*([^、,，/／;；\s）)】\]]+)/.exec(title);
  if (who) {
    assignee = who[1];
    title = title.replace(who[0], '');
  }
  const due = /(?:期限|期日|締切)\s*[:：]\s*([0-9０-９令和年月日/／.\-]+)/.exec(title);
  const day = due && parseDay(due[1], today);
  if (day) {
    dueDate = day;
    title = title.replace(due[0], '');
  }
  if (!assignee && !dueDate) return { title: text, assignee, dueDate };
  return {
    title: title
      .replace(/([（(【\[])[\s、,，/／]+/g, '$1')
      .replace(/[\s、,，/／]+([）)】\]])/g, '$1')
      .replace(/[（(【\[][）)】\]]/g, '')
      .replace(/^[\s、,，]+|[\s、,，]+$/g, ''),
    assignee,
    dueDate,
  };
}
