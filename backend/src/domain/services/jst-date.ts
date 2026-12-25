import { ValidationError } from '../errors';

// 日本時間（UTC+9、夏時間なし）での日付の扱い。
// 「日」だけを持つ項目（タスクの開始日・期限、日次ダイジェストの対象日）は、
// その暦日の UTC 0 時として保存する。画面は先頭 10 文字をそのまま日付として読む。

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const HAS_OFFSET = /T.*(?:Z|[+-]\d{2}:?\d{2})$/i;
const LEADING_YMD = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/;

function utcDay(year: number, month: number, day: number): Date | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * 日付または日時の文字列を、日本時間の暦日（UTC 0 時の Date）に揃える。
 * 時差付きの日時は日本時間に直した日、時差のない日時は書かれている日をそのまま使う。
 * 日付として読めなければ null。
 */
export function parseJstDay(raw: string): Date | null {
  const v = raw.trim();
  if (!v) return null;

  if (HAS_OFFSET.test(v)) {
    const at = new Date(v).getTime();
    if (Number.isNaN(at)) return null;
    return new Date(Math.floor((at + JST_OFFSET_MS) / DAY_MS) * DAY_MS);
  }

  const ymd = LEADING_YMD.exec(v);
  if (ymd) return utcDay(Number(ymd[1]), Number(ymd[2]), Number(ymd[3]));

  // 「08/Sep/26 12:00 AM」（Jira）など。時差がないので、読み取れた年月日をそのまま使う。
  const d = new Date(v.replace(/\//g, '-'));
  if (Number.isNaN(d.getTime())) return null;
  return utcDay(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

/** YYYY-MM-DD の日本時間 0 時（addDays で日数を足せる）。日付のみの文字列でなければ null。 */
export function jstDayStart(day: string, addDays = 0): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const at = parseJstDay(day);
  return at && new Date(at.getTime() - JST_OFFSET_MS + addDays * DAY_MS);
}

/** リクエストの日付項目を日本時間の暦日に揃える。未指定は undefined、空・null は null（解除）。 */
export function toJstDay(value?: string | null): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const day = parseJstDay(value);
  if (!day) throw new ValidationError(`日付の形式が正しくありません: ${value}`);
  return day;
}
