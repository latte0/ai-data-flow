import { parseCsv } from './csv';

describe('parseCsv', () => {
  it('引用符の中の改行・カンマ・引用符を値として読む', () => {
    expect(parseCsv('a,b\r\n"1行目\n2行目","x, ""y"""\r\n')).toEqual([
      { line: 1, values: ['a', 'b'] },
      { line: 2, values: ['1行目\n2行目', 'x, "y"'] },
    ]);
  });

  it('BOM・空行・前後の空白を取り除き、行番号は元のファイルに合わせる', () => {
    expect(parseCsv('\uFEFFa , b\n\n , \n1,2')).toEqual([
      { line: 1, values: ['a', 'b'] },
      { line: 4, values: ['1', '2'] },
    ]);
  });

  it('途中の行で改行を含んでも、次の行番号がずれない', () => {
    expect(parseCsv('"a\nb"\nc').map((r) => r.line)).toEqual([1, 3]);
  });
});
