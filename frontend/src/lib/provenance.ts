/** 記録の「確かさ」と「出どころ」。ナレッジ文書・画面仕様など、資料から写した記録で共通に使う。 */

export const CONFIDENCES = ['CONFIRMED', 'HYPOTHESIS', 'UNCONFIRMED'] as const
export type Confidence = (typeof CONFIDENCES)[number]

export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  CONFIRMED: '確認済み',
  HYPOTHESIS: '仮説',
  UNCONFIRMED: '要確認',
}

export const CONFIDENCE_CLASS: Record<Confidence, string> = {
  CONFIRMED: 'bg-emerald-100 text-emerald-700',
  HYPOTHESIS: 'bg-amber-100 text-amber-800',
  UNCONFIRMED: 'bg-rose-100 text-rose-700',
}

export interface RecordSource {
  title?: string
  date?: string
  place?: string
}

/** 出どころを1行にする。何も無ければ空文字。 */
export function sourceText(source: RecordSource | null | undefined): string {
  return [source?.title, source?.date, source?.place].filter(Boolean).join('・')
}
