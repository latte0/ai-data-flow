'use client'

import { useEffect, useRef } from 'react'
import { hashOf, type TocItem } from '@/lib/markdown-document'
import { cn } from '@/lib/utils'

/** 目次。今読んでいる章に印を付け、目次の中でも見える位置に保つ。 */
export function DocumentToc({
  toc,
  activeId,
  onNavigate,
}: {
  toc: TocItem[]
  activeId: string | null
  onNavigate: (hash: string) => void
}) {
  const listRef = useRef<HTMLUListElement>(null)
  const top = Math.min(...toc.map((t) => t.level))

  useEffect(() => {
    const list = listRef.current
    const item = list?.querySelector<HTMLElement>('[aria-current="location"]')
    if (!list || !item) return
    // scrollIntoView はページごと動くことがあるので、目次の中だけを動かす
    const box = list.getBoundingClientRect()
    const at = item.getBoundingClientRect()
    if (at.top < box.top) list.scrollTop -= box.top - at.top + 24
    else if (at.bottom > box.bottom) list.scrollTop += at.bottom - box.bottom + 24
  }, [activeId])

  return (
    <ul ref={listRef} className="max-h-[60vh] space-y-0.5 overflow-y-auto text-sm lg:max-h-[calc(100vh-7rem)]">
      {toc.map((item) => {
        const active = item.id === activeId
        return (
          <li key={item.id}>
            <a
              href={hashOf(item.id)}
              aria-current={active ? 'location' : undefined}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey) return
                e.preventDefault()
                onNavigate(hashOf(item.id))
              }}
              style={{ paddingLeft: `${0.5 + (item.level - top) * 0.75}rem` }}
              className={cn(
                'block break-words rounded border-l-2 border-transparent py-1 pr-2 leading-5 text-gray-600 hover:bg-gray-100 hover:text-gray-900',
                active && 'border-blue-600 bg-blue-50 font-medium text-blue-800',
              )}
            >
              {item.text}
            </a>
          </li>
        )
      })}
    </ul>
  )
}
