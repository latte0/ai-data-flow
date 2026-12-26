import { describe, expect, it } from 'vitest'
import { findHashTarget, hashOf, parseMarkdown, replaceLines, sectionLines } from './markdown-document'

const DOC = [
  'まえがき', // 1
  '', // 2
  '# 受注業務', // 3
  '', // 4
  '本文', // 5
  '', // 6
  '## 1. **受付**（電話）', // 7
  '', // 8
  '- a', // 9
  '- b', // 10
  '', // 11
  '## 受付', // 12
  '', // 13
  '| 項目 | 数 |', // 14
  '|---|---:|', // 15
  '| 注文 | 1 |', // 16
  '', // 17
  '## 受付', // 18
  '', // 19
  '```', // 20
  '# 見出しではない', // 21
  '```', // 22
].join('\n')

describe('parseMarkdown', () => {
  it('見出しごとに章へ分け、目次と行番号を持つ', () => {
    const { sections, toc } = parseMarkdown(DOC)
    expect(sections.map((s) => [s.id, s.level, s.start, s.end])).toEqual([
      [null, 0, 1, 3],
      ['受注業務', 1, 3, 7],
      ['1-受付電話', 2, 7, 12],
      ['受付', 2, 12, 18],
      ['受付-2', 2, 18, 23],
    ])
    expect(toc.map((t) => t.text)).toEqual(['受注業務', '1. 受付（電話）', '受付', '受付'])
  })

  it('空の文書でも壊れない', () => {
    expect(parseMarkdown('')).toEqual({ sections: [], toc: [] })
  })

  it('改行コードが混ざっていても行番号がずれない', () => {
    expect(parseMarkdown('# a\r\n\r\n## b\r\n').toc.map((t) => t.line)).toEqual([1, 3])
  })
})

describe('findHashTarget', () => {
  const { sections } = parseMarkdown(DOC)
  it('章の名前でも行番号でも、その章が見つかる', () => {
    expect(findHashTarget(sections, '#受付-2')).toEqual({ section: '受付-2', line: 18 })
    expect(findHashTarget(sections, `#${encodeURIComponent('受注業務')}`)).toEqual({ section: '受注業務', line: 3 })
    expect(findHashTarget(sections, '#L16')).toEqual({ section: '受付', line: 16 })
    expect(findHashTarget(sections, '#L1')).toEqual({ section: null, line: 1 })
  })
  it('無い章・壊れたハッシュは null', () => {
    expect(findHashTarget(sections, '#ない章')).toBeNull()
    expect(findHashTarget(sections, '#%E3%81')).toBeNull()
    expect(findHashTarget(sections, '')).toBeNull()
    expect(findHashTarget(sections, '#L999')).toBeNull()
  })
  it('hashOf で作ったリンクは元の章に戻る', () => {
    expect(findHashTarget(sections, hashOf('1-受付電話'))?.line).toBe(7)
  })
})

describe('章ごとに直す', () => {
  const { sections } = parseMarkdown(DOC)
  it('下の見出しを含めた章の範囲を返す', () => {
    // 「受注業務」は、その下の ## も含む
    expect(sectionLines(sections, 1)).toEqual({ start: 3, end: 23 })
    expect(sectionLines(sections, 2)).toEqual({ start: 7, end: 12 })
  })
  it('その範囲だけを入れ替え、ほかの行は変えない', () => {
    const next = replaceLines(DOC, { start: 7, end: 12 }, '## 1. 受付\n\n新しい本文')
    expect(next.split('\n').slice(4, 11)).toEqual(['本文', '', '## 1. 受付', '', '新しい本文', '', '## 受付'])
    expect(next.endsWith('```')).toBe(true)
  })
  it('最後の章・全文も入れ替えられる', () => {
    expect(replaceLines('# a\n\nx', { start: 1, end: 4 }, '# b')).toBe('# b')
    expect(replaceLines('# a\n\n# b\n', { start: 3, end: 5 }, '# c')).toBe('# a\n\n# c')
  })
})
