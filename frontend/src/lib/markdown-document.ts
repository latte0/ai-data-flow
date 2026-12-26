import MarkdownIt from 'markdown-it'
import type Token from 'markdown-it/lib/token.mjs'

/**
 * Markdown の文書を、章（見出し）ごとに分けて読めるようにする。
 *
 * - 生の HTML は解釈しない（html: false）。文字としてそのまま表示される。
 * - 章のハッシュは見出しの文字から作る（#受付）。同じ見出しは -2, -3 を付ける。
 * - 検索から開くときは行番号（#L120）でも指せる。行番号は 1 始まり。
 */

const md = new MarkdownIt({ html: false, linkify: true, breaks: true })

// 元の決まりでは、「**伝票(写し)**です」のように、かっこのすぐ外に文字が続くと太字にならない。
// 英語の単語の区切りを前提にした決まりなので、外側が日本語の文字のときは太字の始まり・終わりと認める。
const JAPANESE = /[\u3005-\u3007\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff\uff66-\uff9f]/
const isText = (ch: string | undefined) => !!ch && !/\s/.test(ch)

md.inline.State = class extends md.inline.State {
  scanDelims(start: number, canSplitWord: boolean) {
    const found = super.scanDelims(start, canSplitWord)
    if (this.src[start] !== '*') return found
    const before = this.src[start - 1]
    const after = this.src[start + found.length]
    return {
      ...found,
      can_open: found.can_open || (JAPANESE.test(before ?? '') && isText(after)),
      can_close: found.can_close || (JAPANESE.test(after ?? '') && isText(before)),
    }
  }
}

export interface MdNode {
  token: Token
  children: MdNode[]
}

export interface MdSection {
  /** ハッシュに使う名前。見出しより前の部分は null */
  id: string | null
  heading: string
  level: number
  /** 章の最初の行（1 始まり） */
  start: number
  /** 章の次の行（1 始まり。この行は含まない） */
  end: number
  nodes: MdNode[]
}

export interface TocItem {
  id: string
  text: string
  level: number
  line: number
}

export interface LineRange {
  start: number
  end: number
}

export interface HashTarget {
  section: string | null
  line: number
}

export const normalizeNewlines = (text: string) => text.replace(/\r\n?/g, '\n')

/** 開始・終了の並びを入れ子にする。 */
function toTree(tokens: Token[]): MdNode[] {
  const root: MdNode[] = []
  const stack: MdNode[][] = [root]
  for (const token of tokens) {
    if (token.nesting === -1) {
      if (stack.length > 1) stack.pop()
      continue
    }
    const node: MdNode = { token, children: token.children ? toTree(token.children) : [] }
    stack[stack.length - 1].push(node)
    if (token.nesting === 1) stack.push(node.children)
  }
  return root
}

/** 装飾を外した文字だけを取り出す。 */
function textOf(nodes: MdNode[]): string {
  return nodes
    .map(({ token, children }) => {
      if (token.type === 'text' || token.type === 'code_inline') return token.content
      if (token.type === 'softbreak' || token.type === 'hardbreak') return ' '
      if (token.type === 'image') return token.content
      return textOf(children)
    })
    .join('')
    .trim()
}

/** 文字・数字・空白・_・- のほか */
const NOT_SLUG = new RegExp('[^\\p{L}\\p{N}\\s_-]', 'gu')

/** 見出しの文字をハッシュに使える形にする（文字・数字・_・- だけを残す）。 */
function slugOf(text: string): string {
  return (
    text
      .normalize('NFKC')
      .toLowerCase()
      .replace(NOT_SLUG, '')
      .trim()
      .replace(/\s+/g, '-') || '章'
  )
}

export function parseMarkdown(source: string): { sections: MdSection[]; toc: TocItem[] } {
  const text = normalizeNewlines(source)
  const nodes = toTree(md.parse(text, {}))
  const lastLine = text.split('\n').length + 1
  const used = new Set<string>()
  const sections: MdSection[] = []

  for (const node of nodes) {
    const start = (node.token.map?.[0] ?? 0) + 1
    if (node.token.type === 'heading_open') {
      const heading = textOf(node.children)
      const base = slugOf(heading)
      let id = base
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`
      used.add(id)
      sections.push({ id, heading, level: Number(node.token.tag.slice(1)), start, end: lastLine, nodes: [node] })
    } else if (sections.length === 0) {
      sections.push({ id: null, heading: '', level: 0, start: 1, end: lastLine, nodes: [node] })
    } else {
      sections[sections.length - 1].nodes.push(node)
    }
  }
  sections.forEach((section, i) => {
    if (i + 1 < sections.length) section.end = sections[i + 1].start
  })
  const toc = sections.flatMap(({ id, heading, level, start }) =>
    id === null ? [] : [{ id, text: heading || '（無題）', level, line: start }],
  )
  return { sections, toc }
}

export const hashOf = (id: string) => `#${encodeURIComponent(id)}`

/** URL のハッシュが指す章と行。見つからなければ null。 */
export function findHashTarget(sections: MdSection[], hash: string): HashTarget | null {
  let name: string
  try {
    name = decodeURIComponent(hash.replace(/^#/, ''))
  } catch {
    return null
  }
  if (!name) return null
  const named = sections.find((s) => s.id === name)
  if (named) return { section: named.id, line: named.start }
  const line = Number(/^L(\d+)$/.exec(name)?.[1])
  const at = sections.find((s) => line >= s.start && line < s.end)
  return at ? { section: at.id, line } : null
}

/** 章の範囲。その章の下にある、より小さい見出しの章も含める。 */
export function sectionLines(sections: MdSection[], index: number): LineRange {
  const { start, level } = sections[index]
  const next = sections.slice(index + 1).find((s) => s.level <= level)
  return { start, end: next?.start ?? sections[sections.length - 1].end }
}

export function linesOf(text: string, { start, end }: LineRange): string {
  return normalizeNewlines(text).split('\n').slice(start - 1, end - 1).join('\n')
}

/** 指定した範囲の行だけを入れ替える。続く章との間には空行を 1 つ残す。 */
export function replaceLines(text: string, { start, end }: LineRange, replacement: string): string {
  const lines = normalizeNewlines(text).split('\n')
  const after = lines.slice(end - 1)
  const body = normalizeNewlines(replacement).replace(/\n+$/, '')
  return [...lines.slice(0, start - 1), body, ...(after.length > 0 ? ['', ...after] : [])].join('\n')
}
