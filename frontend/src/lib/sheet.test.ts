import { describe, expect, it } from 'vitest';
import { parseTsv, toTsv } from './sheet';

describe('Excel との貼り付け・コピー', () => {
  it('行と列に分け、最後の改行では行を増やさない。途中の空行は残す', () => {
    expect(parseTsv('a\tb\r\n\r\nc\t\r\n')).toEqual([['a', 'b'], [''], ['c', '']]);
    expect(parseTsv('1つだけ')).toEqual([['1つだけ']]);
  });

  it('セルの中の改行・タブ・引用符を、1つのセルとして読む', () => {
    expect(parseTsv('"1行目\n2行目"\t"「""強調""」"\n')).toEqual([['1行目\n2行目', '「"強調"」']]);
    expect(parseTsv('幅は 5" です\tb')).toEqual([['幅は 5" です', 'b']]);
  });

  it('書き出したものを読み戻すと、同じになる', () => {
    const table = [['a\nb', 'c"d'], ['', 'e\tf']];
    expect(parseTsv(toTsv(table))).toEqual(table);
    expect(toTsv([['a', 'b'], ['c', '']])).toBe('a\tb\nc\t');
  });
});
