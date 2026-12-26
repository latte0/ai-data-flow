import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { buildXlsx, readXlsx } from './xlsx-lite';

const sheet = { name: '一覧', columns: [{ header: '番号', width: 8 }, { header: '内容', width: 40 }], rows: [['Q-1', '1行目\n2行目'], ['Q-2', '<a> & "b"']] };

describe('Excel の書き出しと読み込み', () => {
  it('書き出したものを読むと同じ内容になる（改行・記号も）', () => {
    const [read] = readXlsx(buildXlsx(sheet));
    expect(read).toEqual({ name: '一覧', rows: [['番号', '内容'], ...sheet.rows] });
  });

  it('見出しの前に題名を付けられる', () => {
    const [read] = readXlsx(buildXlsx({ ...sheet, heading: ['ご意見の対応表', '2026/4/10 現在'] }));
    expect(read.rows[0][0]).toBe('ご意見の対応表');
    expect(read.rows.slice(-3)[0]).toEqual(['番号', '内容']);
  });

  it('数式に見える文字も、文字のまま入る。使えない制御文字は除く', () => {
    const [read] = readXlsx(buildXlsx({ ...sheet, rows: [['=1+1', 'a\u0001b']] }));
    expect(read.rows[1]).toEqual(['=1+1', 'ab']);
  });

  it('シート名に使えない文字は除く', () => {
    expect(readXlsx(buildXlsx({ ...sheet, name: 'A/B:[C]' }))[0].name).toBe('ABC');
  });
});

/** Excel が保存する形に近いファイル（共有文字列・ふりがな・日付・空きセル）。 */
const excelLike = () =>
  zipSync({
    'xl/workbook.xml': strToU8('<workbook xmlns="m" xmlns:r="r"><sheets><sheet name="質問" sheetId="1" r:id="rId3"/></sheets></workbook>'),
    'xl/_rels/workbook.xml.rels': strToU8('<Relationships><Relationship Id="rId3" Target="worksheets/sheet7.xml"/></Relationships>'),
    'xl/sharedStrings.xml': strToU8('<sst><si><t>題名</t></si><si><r><t>締め</t></r><r><t xml:space="preserve"> 時間</t></r><rPh sb="0" eb="1"><t>シ</t></rPh></si></sst>'),
    'xl/styles.xml': strToU8('<styleSheet><numFmts><numFmt numFmtId="176" formatCode="yyyy/m/d"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="176"/></cellXfs></styleSheet>'),
    'xl/worksheets/sheet7.xml': strToU8(
      '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>期限</t></is></c></row>' +
        '<row r="3"><c r="A3" t="s"><v>1</v></c><c r="B3"><v>12</v></c><c r="C3" s="1"><v>46132</v></c><c r="D3" s="2"><v>46132.5</v></c><c r="E3" t="str"><f>A1</f><v>式の結果</v></c></row></sheetData></worksheet>',
    ),
  });

describe('Excel で作られたファイル', () => {
  it('共有文字列をつなぎ、ふりがなは入れない。日付は YYYY-MM-DD、空きセルは空文字', () => {
    expect(readXlsx(excelLike())).toEqual([
      { name: '質問', rows: [['題名', '', '期限'], ['締め 時間', '12', '2026-04-20', '2026-04-20', '式の結果']] },
    ]);
  });

  it('Excel でないファイルは、分かる文で断る', () => {
    expect(() => readXlsx(strToU8('こんにちは'))).toThrow('Excel');
    expect(() => readXlsx(zipSync({ 'a.txt': strToU8('x') }))).toThrow('Excel');
  });
});
