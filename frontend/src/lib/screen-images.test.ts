import { describe, expect, it } from 'vitest'
import { matchScreenByFilename, sortByFilename } from './screen-images'

const screens = [
  { id: 'a', code: 'S-01' },
  { id: 'b', code: 'S-1' },
  { id: 'c', code: 'S-010' },
  { id: 'd', code: 'M-01-2' },
  { id: 'e', code: 'M-01' },
  { id: 'f', code: '受注一覧' },
]
const match = (name: string) => matchScreenByFilename(name, screens)?.id ?? null

describe('matchScreenByFilename（ファイル名の頭の画面 ID）', () => {
  it.each([
    ['S-01_一覧.png', 'a'],
    ['s-01.PNG', 'a'],
    ['S01 一覧.png', 'a'],
    ['S_01-詳細.jpg', 'a'],
    ['Ｓ－０１＿一覧.png', 'a'], // 全角
    ['S-010_x.png', 'c'],
    ['S-1.png', 'b'],
    ['S-01-2.png', 'a'], // 2枚目
    ['M-01-2_確認.png', 'd'], // 長い画面 ID を先に見る
    ['M-01_確認.png', 'e'],
    ['受注一覧.png', 'f'],
    ['フォルダ/S-01.png', 'a'],
  ])('%s → %s', (name, id) => expect(match(name)).toBe(id))

  it.each(['S-011.png', 'S-01a.png', '一覧_S-01.png', '一覧.png', '.png', ''])('%s は合わない', (name) =>
    expect(match(name)).toBeNull(),
  )
})

it('ファイル名の数字の順に並べる', () => {
  const names = ['S-01-10.png', 'S-01-2.png', 'S-01-1.png'].map((name) => ({ name }))
  expect(sortByFilename(names).map((f) => f.name)).toEqual(['S-01-1.png', 'S-01-2.png', 'S-01-10.png'])
})
