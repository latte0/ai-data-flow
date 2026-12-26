import { t } from './dsl.mjs'

const group = '全体'
const go = (path, wait = 900) => async (s, ctx) => {
  await s.open(typeof path === 'function' ? path(ctx) : ctx.base + path)
  await s.settle(wait)
}

export const start = {
  id: 'start', group, name: 'はじめかた', menu: null, path: '/dashboard',
  purpose: 'プロジェクトを選び、左のメニューから順番に使います。',
  home: () => '/dashboard',
  slide: { before: go(() => '/dashboard') },
  steps: [
    ['プロジェクトを開く', '一覧から選ぶか、「新規プロジェクト」で作ります。', t('発注業務DX', { tag: 'main a, main p, main h3', nth: 0 })],
    ['左のメニューを上から進む', '背景・目的、共通マスタ、現状把握の順に入れます。', null],
    ['迷ったらガイドを見る', '「操作方法」を押すと、その画面の使い方が出ます。', t('操作方法', { tag: 'main button' })],
  ],
}

export const overview = {
  id: 'overview', group, name: '全体の流れ', menu: null, path: '/dashboard', slide: 'custom',
  purpose: '現状を図にして、あるべき姿との差を見つけ、打ち手をタスクにするまでを紹介します。',
}
