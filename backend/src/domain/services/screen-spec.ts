import { toText } from './record-provenance';

/** 予定 / 設計済み / 実装済み */
export const SCREEN_STATUSES = ['PLANNED', 'DESIGNED', 'BUILT'] as const;
export type ScreenStatusValue = (typeof SCREEN_STATUSES)[number];

/** 画面の項目 */
export interface ScreenItem {
  name: string;
  type: string;
  required: boolean;
  description: string;
}

/** 画面の操作 */
export interface ScreenAction {
  name: string;
  description: string;
}

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : { name: value };

const TRUE_WORDS = new Set(['true', 'yes', 'はい', '必須', '○', '1']);

const isTrue = (value: unknown): boolean =>
  value === true || TRUE_WORDS.has((toText(value) ?? '').toLowerCase());

const listOf = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : value === null || value === undefined ? [] : [value];

/** 項目の一覧を決まった形にそろえる（名前だけの書き方も受け取り、空の行は落とす）。 */
export function normalizeScreenItems(value: unknown): ScreenItem[] {
  return listOf(value)
    .map((raw) => {
      const row = asRecord(raw);
      return {
        name: toText(row.name) ?? '',
        type: toText(row.type) ?? '',
        required: isTrue(row.required),
        description: toText(row.description) ?? '',
      };
    })
    .filter((item) => item.name || item.description);
}

/** 操作の一覧を決まった形にそろえる。 */
export function normalizeScreenActions(value: unknown): ScreenAction[] {
  return listOf(value)
    .map((raw) => {
      const row = asRecord(raw);
      return { name: toText(row.name) ?? '', description: toText(row.description) ?? '' };
    })
    .filter((action) => action.name || action.description);
}

/** 文章の一覧（決まりごと・未決事項）。空の行は落とす。 */
export function normalizeTextList(value: unknown): string[] {
  return listOf(value).flatMap((v) => toText(v) ?? []);
}

/** 名前の一覧（ロール・要求番号・業務フロー・表）。空と重複を落とす。 */
export function normalizeNameList(value: unknown): string[] {
  return [...new Set(normalizeTextList(value))];
}

/** 次の画面 ID。S-01 の形のうち、いちばん大きい番号の次にする。 */
export function nextScreenCode(codes: string[]): string {
  let max = 0;
  let width = 2;
  for (const code of codes) {
    const m = /^S-(\d{1,6})$/i.exec(code);
    if (!m) continue;
    max = Math.max(max, Number(m[1]));
    width = Math.max(width, m[1].length);
  }
  return `S-${String(max + 1).padStart(width, '0')}`;
}
