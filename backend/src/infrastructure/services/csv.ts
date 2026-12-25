export interface CsvRow {
  /** 元のファイルでの開始行（1始まり） */
  line: number;
  values: string[];
}

/**
 * CSV を行に分ける。引用符の中の改行・カンマは値として扱う。
 * 先頭の BOM と空行は読み飛ばし、値の前後の空白は取り除く。
 */
export function parseCsv(text: string): CsvRow[] {
  const src = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const rows: CsvRow[] = [];
  let values: string[] = [];
  let current = '';
  let inQuotes = false;
  let line = 1;
  let startLine = 1;

  const endRow = () => {
    values.push(current.trim());
    if (values.some((v) => v !== '')) rows.push({ line: startLine, values });
    values = [];
    current = '';
  };

  for (let i = 0; i < src.length; i++) {
    const char = src[i];
    if (char === '\n') line += 1;

    if (char === '"') {
      if (inQuotes && src[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      values.push(current.trim());
      current = '';
    } else if (char === '\n' && !inQuotes) {
      endRow();
      startLine = line;
    } else {
      current += char;
    }
  }
  endRow();
  return rows;
}
