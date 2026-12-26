/**
 * 記録の「出どころ」と「確かさ」。ナレッジ文書・画面仕様など、資料から写した記録で共通に使う。
 */

/** 確認済み / 仮説 / 要確認 */
export const CONFIDENCES = ['CONFIRMED', 'HYPOTHESIS', 'UNCONFIRMED'] as const;
export type Confidence = (typeof CONFIDENCES)[number];

/** 出どころ（資料名・日付・場所）。分かる項目だけを持つ。 */
export interface RecordSource {
  title?: string;
  date?: string;
  place?: string;
}

export function isConfidence(value: unknown): value is Confidence {
  return (CONFIDENCES as readonly unknown[]).includes(value);
}

/** 文字（数字も可）を前後の空白を除いて返す。空・文字以外は null。 */
export function toText(value: unknown): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  return String(value).trim() || null;
}

/** 空の項目を落とす。文字だけなら資料名とみなす。何も無ければ null。 */
export function normalizeSource(value: unknown): RecordSource | null {
  const title = toText(value);
  if (title) return { title };
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const out: RecordSource = {};
  for (const key of ['title', 'date', 'place'] as const) {
    const text = toText((value as Record<string, unknown>)[key]);
    if (text) out[key] = text;
  }
  return Object.keys(out).length > 0 ? out : null;
}
