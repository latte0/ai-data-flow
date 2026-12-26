import { describe, expect, it } from 'vitest'
import { filterScreens, type ScreenSpec } from './screens'

const screen = (patch: Partial<ScreenSpec>): ScreenSpec => ({
  id: patch.code ?? 'x', projectId: 'p1', code: 'S-01', name: '受注一覧', path: null, purpose: null, status: 'PLANNED',
  roleNames: [], items: [], actions: [], rules: [], openQuestions: [], requirementCodes: [], flowNames: [], tableNames: [],
  images: [], externalRef: null, source: null, confidence: null, order: 0, createdAt: '', updatedAt: '', ...patch,
})

const screens = [
  screen({ code: 'S-01', name: '受注一覧', status: 'BUILT', roleNames: ['営業事務'] }),
  screen({ code: 'S-02', name: '受注登録', roleNames: ['営業事務', '倉庫'], items: [{ name: '納期', type: '日付', required: true, description: '' }] }),
  screen({ code: 'S-03', name: '在庫照会', roleNames: ['倉庫'], purpose: '在庫の数を確かめる' }),
]
const codes = (filter: Partial<Parameters<typeof filterScreens>[1]>) =>
  filterScreens(screens, { query: '', status: '', role: '', ...filter }).map((s) => s.code)

describe('filterScreens', () => {
  it('条件がなければ全部出す', () => expect(codes({})).toEqual(['S-01', 'S-02', 'S-03']))
  it('画面名・目的・項目名から探す', () => {
    expect(codes({ query: '受注' })).toEqual(['S-01', 'S-02'])
    expect(codes({ query: '納期' })).toEqual(['S-02'])
    expect(codes({ query: '在庫の数' })).toEqual(['S-03'])
  })
  it('全角でも、空白で区切った複数の語でも探せる', () => {
    expect(codes({ query: 'ｓ－０２'.replace('－', '-') })).toEqual(['S-02'])
    expect(codes({ query: '受注　納期' })).toEqual(['S-02'])
    expect(codes({ query: '受注 在庫' })).toEqual([])
  })
  it('状態と使う人を合わせて絞り込む', () => {
    expect(codes({ role: '倉庫' })).toEqual(['S-02', 'S-03'])
    expect(codes({ role: '営業事務', status: 'BUILT' })).toEqual(['S-01'])
  })
})
