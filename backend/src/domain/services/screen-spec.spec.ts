import { nextScreenCode, normalizeNameList, normalizeScreenItems, normalizeTextList } from './screen-spec';
import { normalizeSource } from './record-provenance';

describe('画面仕様の値をそろえる', () => {
  it('項目は名前だけでも受け取り、空の行を落とす', () => {
    expect(normalizeScreenItems(['数量', { name: ' 単価 ', type: '数値', required: '必須' }, {}, null])).toEqual([
      { name: '数量', type: '', required: false, description: '' },
      { name: '単価', type: '数値', required: true, description: '' },
    ]);
    expect(normalizeScreenItems(null)).toEqual([]);
  });

  it('文章は重複を残し、名前は重複を落とす', () => {
    expect(normalizeTextList([' a ', '', 'a', 1, {}])).toEqual(['a', 'a', '1']);
    expect(normalizeNameList(['営業', '営業 ', ''])).toEqual(['営業']);
  });

  it('次の画面 ID は、いちばん大きい番号の次', () => {
    expect(nextScreenCode([])).toBe('S-01');
    expect(nextScreenCode(['S-01', 'S-09', 'M-50', '一覧'])).toBe('S-10');
    expect(nextScreenCode(['S-001', 'S-012'])).toBe('S-013');
  });

  it('出どころは、分かる項目だけを持つ', () => {
    expect(normalizeSource({ title: '設計書', date: '', place: null, x: 1 })).toEqual({ title: '設計書' });
    expect(normalizeSource(' メモ ')).toEqual({ title: 'メモ' });
    expect(normalizeSource({})).toBeNull();
    expect(normalizeSource(['a'])).toBeNull();
  });
});
