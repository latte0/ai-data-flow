// 手元の時計（日本なら日本時間）での日付・日時の文字列。
// toISOString() は UTC なので、日本時間の朝 9 時前だと前日になり、時刻も 9 時間ずれる。

const pad = (n: number) => String(n).padStart(2, '0');

/** YYYY-MM-DD（<input type="date"> の値）。 */
export function localDateString(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** サーバーの ISO 日時 → YYYY-MM-DDTHH:mm（<input type="datetime-local"> の値）。未設定・不正値は ''。 */
export function toDateTimeLocal(iso: string | null | undefined): string {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  return `${localDateString(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
