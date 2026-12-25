import data from './guide-media.json'

/**
 * 操作動画とスライドの一覧。
 * guide-media.json は docs/feature-guide/lib/publish.mjs が書き出す（手で直さない）。
 * 動画は Vercel Blob、スライドと PDF は public/guide に置いている。
 */
export interface GuideMedia {
  id: string
  /** 左のメニューと同じ順番の通し番号 */
  no: number
  /** 左のメニューの見出し */
  group: string
  title: string
  purpose: string
  /** 動画の長さ（秒） */
  seconds: number
  video: string
  slide: string
  thumb: string
}

export const GUIDE_MEDIA: GuideMedia[] = data.items
export const GUIDE_DOCUMENTS: { title: string; url: string }[] = data.documents

/** マニュアル（MANUAL_ENTRIES のキー）ごとに載せる動画。キーと動画の id が同じものは書かない。 */
const MEDIA_OF_MANUAL: Record<string, string[]> = {
  meetings: ['meetings', 'meeting-occurrences', 'meeting-documents'],
  flows: ['flows-1', 'flows-2', 'flows-3'],
  'asis-tobe': ['asis', 'flow-compare', 'tobe'],
  'gap-items': ['gap-items', 'gap-analysis'],
  tasks: ['tasks', 'kanban', 'agile'],
  'tasks-gantt': ['gantt-1', 'gantt-2', 'gantt-3'],
  'stakeholder-management': ['stakeholders'],
  'risk-management': ['risks'],
  charter: ['background'],
}

/** マニュアルのキーに対応する動画。無ければ空。 */
export function guideMediaOf(manualKey: string): GuideMedia[] {
  const ids = MEDIA_OF_MANUAL[manualKey] ?? [manualKey]
  return ids.flatMap((id) => GUIDE_MEDIA.find((media) => media.id === id) ?? [])
}

/** 秒を「1:24」の形にする。 */
export function formatDuration(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
