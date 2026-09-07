/**
 * 「元の情報リソース」への複数リンク（URL文字列の配列）を正規化する純関数。
 *
 * 前後trim → 空文字を除去 → 重複除去、の順で処理する。
 * DataSourceLocation・DailyDigest など、複数エンティティが同じ形の
 * sourceLinks フィールドを持つため、ドメイン層に共有関数として置く。
 */
export function normalizeSourceLinks(input?: string[] | null): string[] {
  if (!input || !Array.isArray(input)) return [];
  const trimmed = input
    .map((v) => (typeof v === 'string' ? v.trim() : ''))
    .filter((v) => v.length > 0);
  return Array.from(new Set(trimmed));
}
