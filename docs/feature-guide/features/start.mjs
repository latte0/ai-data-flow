import { c, l, ring, t } from './dsl.mjs'

const group = '全体'
const node = (text) => t(text, { tag: '.react-flow__node' })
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
  video: [
    ['ダッシュボードで、使うプロジェクトを選びます。', async (s) => { await s.click(t('グリーンファクトリー食品', { nth: 0 })); await s.settle(1200) }],
    ['プロジェクトの画面では、どこまで入力できたかが分かります。', ring(t('設定の充実度'))],
    ['左のメニューは、進める順番に並んでいます。', ring(t('背景・目的', { exact: true, tag: 'aside a' }))],
    ['画面の右上の「操作方法」を押すと、使い方が出ます。', async (s) => { await s.click(t('操作方法', { tag: 'main button' })); await s.settle(600) }],
  ],
}

export const overview = {
  id: 'overview', group, name: '全体の流れ', menu: null, path: '/dashboard', slide: 'custom',
  purpose: '現状を図にして、あるべき姿との差を見つけ、打ち手をタスクにするまでを紹介します。',
  video: [
    ['例は、食品会社の発注業務です。発注ミスを減らすのが目的です。', go('/background')],
    ['まず、今の業務を図にします。', go((ctx) => `${ctx.base}/flows/${ctx.asis}`, 1200)],
    ['在庫の数を目で確かめて、Excelに書き写しています。', ring(node('在庫数を目視確認'))],
    ['発注書は、FAXで送っています。', ring(node('発注書をFAXで送信'))],
    ['次に、あるべき姿を図にします。', go((ctx) => `${ctx.base}/flows/${ctx.tobe}`, 1200)],
    ['発注の案はシステムが作り、人は確かめて承認します。', ring(node('発注案を確認・承認'))],
    ['2つの図を並べると、なくなる作業が分かります。', go((ctx) => `${ctx.base}/flows/compare?asis=${ctx.asis}`, 1200)],
    ['現状とあるべき姿の差を、課題として書き出します。', async (s, ctx) => { await go('/gap-items')(s, ctx); await s.ring(c('main tbody tr', { nth: 0 })) }],
    ['課題ツリーで、なぜ起きるのかを掘り下げて、打ち手を決めます。', go((ctx) => `${ctx.base}/issue-trees/${ctx.tree}`, 1200)],
    ['打ち手は、すぐやるものと、時間をかけるものに分けます。', go('/roadmap')],
    ['最後にタスクにして、担当と日程を決めます。', async (s, ctx) => { await go('/tasks/gantt')(s, ctx); await s.click(t('月', { exact: true, tag: 'main button' })); await s.settle(500) }],
    ['効果は、発注ミスの件数などの数字で確かめます。', async (s, ctx) => { await go('/business-kpi')(s, ctx); await s.ring(t('発注ミス件数', { nth: 0 })) }],
    ['関係者もリスクも会議の記録も、同じ場所に残ります。', go('/stakeholder-management')],
    ['ClaudeなどのAIからも、MCPを通して読み書きできます。', go('/knowledge/graph', 1200)],
  ],
}
