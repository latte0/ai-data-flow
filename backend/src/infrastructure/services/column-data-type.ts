import type { ColumnDataType } from '../../domain/entities/column.entity';

export const COLUMN_DATA_TYPES: ColumnDataType[] = [
  'STRING',
  'INTEGER',
  'FLOAT',
  'BOOLEAN',
  'DATE',
  'DATETIME',
  'JSON',
  'TEXT',
  'UUID',
];

/** 上から順に評価する。前半は長さ付きの表記（tinyint(1) 等）で決まるもの。 */
const RULES: Array<[RegExp, ColumnDataType]> = [
  // MySQL では tinyint(1) を真偽値、char(36) を UUID の格納に使う慣習がある
  [/^tinyint\(1\)|^bool|^bit(\(1\))?$/, 'BOOLEAN'],
  [/^char(acter)?\(36\)|^uuid|^uniqueidentifier/, 'UUID'],
  [/^json/, 'JSON'],
  [/^(tiny|small|medium|big)?int(eger|\d)?\b|^(small|big)?serial\d?\b|^year\b/, 'INTEGER'],
  [/^(numeric|decimal|dec|number|real|double|float\d?|(small)?money)\b/, 'FLOAT'],
  [/^(timestamp(tz)?|(small)?datetime\d?|timetz|time)\b/, 'DATETIME'],
  [/^date\b/, 'DATE'],
  [/^(tiny|medium|long|n|ci)?text\b|^n?clob\b/, 'TEXT'],
  [/^(n|bp)?(var)?char(acter)?2?\b|^(string|enum|set)\b/, 'STRING'],
];

/** 一般的な SQL の型名（または型の列挙値）を ColumnDataType にする。対応が無ければ null。 */
export function parseColumnDataType(type?: string | null): ColumnDataType | null {
  const t = (type ?? '').trim().toLowerCase();
  const exact = COLUMN_DATA_TYPES.find((v) => v.toLowerCase() === t);
  return exact ?? RULES.find(([pattern]) => pattern.test(t))?.[1] ?? null;
}

/** 取り込み用。対応が無い型は STRING とする。 */
export function toColumnDataType(type?: string | null): ColumnDataType {
  return parseColumnDataType(type) ?? 'STRING';
}
