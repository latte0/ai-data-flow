import { findSectionMatches } from './markdown-sections';

const DOC = [
  '# 受注業務', // 1
  '', // 2
  '全体の流れ。', // 3
  '', // 4
  '## 1. **受付**', // 5
  '', // 6
  '電話で注文を受ける。', // 7
  '注文は電話か FAX。', // 8
  '', // 9
  '```', // 10
  '# これは見出しではない', // 11
  '```', // 12
  '', // 13
  '## 2. 登録 ##', // 14
  '', // 15
  '| 項目 | 説明 |', // 16
  '|---|---|', // 17
  '| 注文番号 | 自動で採番 |', // 18
].join('\n');

describe('findSectionMatches（検索語のある章）', () => {
  it('章ごとに最初の1か所を、行番号・見出し・前後の文と返す', () => {
    expect(findSectionMatches(DOC, '注文')).toEqual([
      { line: 7, heading: '1. 受付', snippet: '電話で注文を受ける。' },
      { line: 18, heading: '2. 登録', snippet: '注文番号 / 自動で採番' },
    ]);
  });

  it('コードの中の # は見出しにしない', () => {
    expect(findSectionMatches(DOC, '見出しではない')[0]).toMatchObject({ line: 11, heading: '1. 受付' });
  });

  it('見出しそのものにも当たる。大文字・小文字は区別しない', () => {
    expect(findSectionMatches(DOC, '受注業務')[0]).toEqual({ line: 1, heading: '受注業務', snippet: '受注業務' });
    expect(findSectionMatches(DOC, 'fax')[0].line).toBe(8);
  });

  it('長い行は、検索語のまわりだけを返す', () => {
    const [m] = findSectionMatches(`${'あ'.repeat(500)}目印${'い'.repeat(500)}`, '目印');
    expect(m.heading).toBeNull();
    expect(m.snippet).toContain('目印');
    expect(m.snippet.length).toBeLessThan(140);
  });

  it('空白で区切った言葉は、どれかがある章を返す', () => {
    expect(findSectionMatches(DOC, '電話　自動').map((m) => m.line)).toEqual([7, 18]);
  });

  it('件数の上限と、空の検索語', () => {
    const many = Array.from({ length: 30 }, (_, i) => `## ${i}\n\n語`).join('\n');
    expect(findSectionMatches(many, '語')).toHaveLength(5);
    expect(findSectionMatches(many, '語', 2)).toHaveLength(2);
    expect(findSectionMatches(DOC, '  ')).toEqual([]);
    expect(findSectionMatches('', '語')).toEqual([]);
  });
});
