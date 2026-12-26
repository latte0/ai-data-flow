import { useCallback, useEffect, useState } from 'react'
import { sectionDomId } from '@/components/markdown/markdown-view'
import { findHashTarget, type MdSection } from '@/lib/markdown-document'

const FLASH = ['bg-yellow-100', 'transition-colors', 'duration-700']

/**
 * URL のハッシュだけを変える。history の state（Next.js のルーターの情報）は引き継ぐ。
 * location.hash で変えると state が空になり、別のページから「戻る」で戻れなくなる。
 */
export function setLocationHash(hash: string, mode: 'push' | 'replace') {
  window.history[mode === 'push' ? 'pushState' : 'replaceState'](window.history.state, '', hash)
}

/** ハッシュの指す場所（章か行）を探す。行は、その行を含むいちばん近いかたまり。 */
function elementFor(sections: MdSection[], hash: string): { element: HTMLElement; exact: boolean } | null {
  const target = findHashTarget(sections, hash)
  const section = target && document.getElementById(sectionDomId(target.section))
  if (!target || !section) return null
  const start = sections.find((s) => s.id === target.section)?.start
  if (target.line === start) return { element: section, exact: false }
  let best: HTMLElement | null = null
  section.querySelectorAll<HTMLElement>('[data-line]').forEach((el) => {
    if (Number(el.dataset.line) <= target.line) best = el
  })
  return { element: best ?? section, exact: best !== null }
}

/**
 * 章ごとのリンク（URL のハッシュ）で文書の中を移り、今読んでいる章を知らせる。
 * 見出しの id は画面側と重ならない名前にしているので、移動はブラウザーに任せずここで行う。
 */
export function useSectionNavigation(sections: MdSection[]) {
  const [activeId, setActiveId] = useState<string | null>(null)

  const scrollToHash = useCallback(
    (hash: string) => {
      const found = elementFor(sections, hash)
      if (!found) return
      const { element, exact } = found
      element.scrollIntoView({ block: exact ? 'center' : 'start' })
      if (!exact) return
      element.classList.add(...FLASH)
      window.setTimeout(() => element.classList.remove(FLASH[0]), 2000)
    },
    [sections],
  )

  // 開いたとき・戻る／進む・章のリンクを押したとき
  useEffect(() => {
    if (sections.length === 0) return
    const go = () => scrollToHash(window.location.hash)
    go()
    window.addEventListener('hashchange', go)
    return () => window.removeEventListener('hashchange', go)
  }, [sections, scrollToHash])

  const navigate = useCallback(
    (hash: string) => {
      if (window.location.hash !== hash) setLocationHash(hash, 'push')
      scrollToHash(hash)
    },
    [scrollToHash],
  )

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const visible = new Set<string>()
    const ids = sections.flatMap((s) => (s.id === null ? [] : [s.id]))
    const byDomId = new Map(ids.map((id) => [sectionDomId(id), id]))
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = byDomId.get(entry.target.id)!
          if (entry.isIntersecting) visible.add(id)
          else visible.delete(id)
        }
        const first = ids.find((id) => visible.has(id))
        if (first !== undefined) setActiveId(first)
      },
      // 画面の上のほうにある章を「今読んでいる章」とみなす
      { rootMargin: '-80px 0px -70% 0px' },
    )
    byDomId.forEach((_, domId) => {
      const element = document.getElementById(domId)
      if (element) observer.observe(element)
    })
    return () => observer.disconnect()
  }, [sections])

  return { activeId, navigate }
}
