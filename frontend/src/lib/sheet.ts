/** Excel・Google スプレッドシートと、コピー・貼り付けでやりとりするための文字の形。 */

/** 引用符つきの区切り文字の表を読む（セルの中の改行と "" を扱う）。 */
export function splitDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (ch === '"' && cell === '') {
      quoted = true;
    } else if (ch === delimiter || ch === '\n') {
      row.push(cell);
      cell = '';
      if (ch === '\n') {
        rows.push(row);
        row = [];
      }
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  rows.push(row);
  return rows;
}

/** 貼り付けた文字を、行と列に分ける。セルの位置がずれないよう、空の行も残す。 */
export function parseTsv(raw: string): string[][] {
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  // Excel は最後の行のあとにも改行を付ける。
  return splitDelimited(text.endsWith('\n') ? text.slice(0, -1) : text, '\t');
}

/** 行と列を、そのまま Excel に貼れる文字にする。 */
export function toTsv(rows: readonly (readonly string[])[]): string {
  const quote = (cell: string) => (/[\t\n\r"]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell);
  return rows.map((row) => row.map(quote).join('\t')).join('\n');
}
