/** ファイル名の頭に付けた画面 ID（S-01_一覧.png）から、どの画面の画像かを決める。 */

const SEPARATOR = /[-_\s]+/

/** 画面 ID を、区切り（- _ 空白）の有無や大文字・全角の違いを気にしない形にする。 */
function codePattern(code: string): RegExp | null {
  const parts = code.normalize('NFKC').trim().split(SEPARATOR).filter(Boolean)
  if (parts.length === 0) return null
  const body = parts.map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[-_\\s]*')
  // S-01 が S-010 や S-01a に当たらないよう、後ろに英数字が続くものは除く
  return new RegExp(`^${body}(?![0-9A-Za-z])`, 'i')
}

/** 合う画面が複数あれば、画面 ID がいちばん長いもの。無ければ null。 */
export function matchScreenByFilename<T extends { code: string }>(
  filename: string,
  screens: T[],
): T | null {
  const name = (filename.split(/[/\\]/).pop() ?? '').normalize('NFKC').replace(/\.[^.]*$/, '')
  if (!name) return null
  const hits = screens.filter((screen) => codePattern(screen.code)?.test(name))
  return hits.sort((a, b) => b.code.length - a.code.length)[0] ?? null
}

export function sortByFilename<T extends { name: string }>(files: T[]): T[] {
  return [...files].sort((a, b) => a.name.localeCompare(b.name, 'ja', { numeric: true }))
}
