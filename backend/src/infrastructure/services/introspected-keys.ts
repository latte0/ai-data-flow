/** 解析先 DB から読んだキー1列分。kind は p: 主キー / u: 一意 / f: 外部キー */
export interface IntrospectedKey {
  kind: string;
  table_name: string;
  column_name: string;
  foreign_table?: string | null;
  foreign_column?: string | null;
}

/**
 * Postgres（public スキーマ）のキー。
 * information_schema の制約ビューは所有者以外には見えない行があり、読み取り専用ユーザーの接続で
 * キーが取れないため、カタログを直接読む。一意は制約でなく索引だけで作られることも多いので索引から読む。
 */
export const POSTGRES_KEYS_SQL = `
  SELECT c.contype::text AS kind,
         t.relname AS table_name,
         a.attname AS column_name,
         ft.relname AS foreign_table,
         fa.attname AS foreign_column
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    CROSS JOIN LATERAL unnest(c.conkey) WITH ORDINALITY AS k(attnum, ord)
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum
    LEFT JOIN pg_class ft ON ft.oid = c.confrelid
    LEFT JOIN pg_attribute fa ON fa.attrelid = c.confrelid AND fa.attnum = c.confkey[k.ord]
   WHERE n.nspname = 'public'
     AND (c.contype = 'p' OR (c.contype = 'f' AND ft.relnamespace = n.oid))
  UNION ALL
  SELECT 'u', t.relname, a.attname, NULL, NULL
    FROM pg_index i
    JOIN pg_class t ON t.oid = i.indrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = i.indkey[0]
   WHERE n.nspname = 'public'
     AND i.indisunique AND NOT i.indisprimary
     AND i.indnatts = 1 AND i.indpred IS NULL`;

/** MySQL（接続中のデータベース）のキー。UNION は照合順序の違いで失敗しうるため、2回に分けて読む。 */
export const MYSQL_KEYS_SQL = [
  `SELECT IF(column_key = 'PRI', 'p', 'u') AS kind,
          table_name AS table_name,
          column_name AS column_name
     FROM information_schema.columns
    WHERE table_schema = DATABASE() AND column_key IN ('PRI', 'UNI')`,
  `SELECT 'f' AS kind,
          table_name AS table_name,
          column_name AS column_name,
          referenced_table_name AS foreign_table,
          referenced_column_name AS foreign_column
     FROM information_schema.key_column_usage
    WHERE table_schema = DATABASE() AND referenced_table_schema = DATABASE()`,
];

export interface ColumnKeyUpdate {
  isPrimaryKey?: true;
  isUnique?: true;
  isForeignKey?: true;
  foreignKeyTable?: string;
  foreignKeyColumn?: string;
}

/**
 * カラムごとの更新内容（テーブル名 → カラム名 → 内容）。
 * DB に制約があるものだけを含める。無いものまで false で上書きすると、
 * 制約を張らない DB で画面から設定した論理的な外部キーが、再解析のたびに消えてしまうため。
 */
export function columnKeyUpdates(
  keys: IntrospectedKey[],
): Map<string, Map<string, ColumnKeyUpdate>> {
  const tables = new Map<string, Map<string, ColumnKeyUpdate>>();
  for (const key of keys) {
    const columns = tables.get(key.table_name) ?? new Map<string, ColumnKeyUpdate>();
    tables.set(key.table_name, columns);
    const update = columns.get(key.column_name) ?? {};
    columns.set(key.column_name, update);
    if (key.kind === 'p') update.isPrimaryKey = true;
    if (key.kind === 'u') update.isUnique = true;
    if (key.kind === 'f' && key.foreign_table && key.foreign_column) {
      update.isForeignKey = true;
      update.foreignKeyTable = key.foreign_table;
      update.foreignKeyColumn = key.foreign_column;
    }
  }
  return tables;
}
