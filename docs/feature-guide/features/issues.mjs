import { c, l, ring, t } from './dsl.mjs'

const group = '課題'
const node = (text) => t(text, { tag: '.react-flow__node' })

export default [
  {
    id: 'issue-trees', group, name: '課題ツリー', path: '/issue-trees',
    purpose: '課題を「なぜ」で掘り下げ、原因ごとに打ち手を決めます。',
    slide: { before: async (s, ctx) => { await s.open(`${ctx.base}/issue-trees/${ctx.tree}`); await s.settle(900) } },
    steps: [
      ['問いから始める', '「なぜ発注ミスが多いのか」のような問いを置きます。', c('.react-flow__node', { nth: 0 })],
      ['原因を下げる', 'カードを選び、「なぜ」を重ねて原因を足します。', c('.react-flow__node', { nth: 1 })],
      ['打ち手を決める', '採用する打ち手から、タスクを作れます。', c('.react-flow__node', { nth: -1 })],
    ],
    video: [
      ['目的に合わせて、ツリーの種類を選べます。', ring(t('Whyツリー', { nth: 0 }))],
      ['作成済みのツリーを開きます。', async (s) => { await s.click(t('なぜ発注ミスが多いのか', { nth: 0 })); await s.settle(1500) }],
      ['左の問いから、右へ、原因と打ち手が並びます。', null],
      ['カードを押すと、内容の編集や、子の追加ができます。', async (s) => { await s.click(c('.react-flow__node', { nth: 1 })); await s.settle(600) }],
    ],
  },
  {
    id: 'gap-items', group, name: 'GAP（課題）', path: '/gap-items',
    purpose: 'あるべき姿と現状の差を、課題として1件ずつ残します。',
    steps: [
      ['差を書く', '「現状」「あるべき姿」「その差」の3つを書きます。', c('main tbody textarea', { nth: 0 })],
      ['優先度と担当を決める', '高い順に手をつけるために、必ず入れます。', t('HIGH', { nth: 0 })],
      ['原因を調べる', '「課題ツリーを作成」で、掘り下げに進みます。', null],
    ],
    video: [
      ['1行が1つの課題です。現状、あるべき姿、差を並べます。', ring(c('main tbody tr', { nth: 0 }))],
      ['「GAP追加」で、課題を増やします。', async (s) => { await s.click(t('GAP追加', { tag: 'main button' })); await s.settle(500) }],
      ['3つの欄を書いて、優先度を選び、追加します。', async (s) => { await s.fill(l('受発注業務'), '調達／発注'); await s.fill(l('紙の注文書'), '発注の承認を口頭で受けている'); await s.fill(l('Webフォームで'), '承認の記録が画面に残る'); await s.fill(l('手入力による'), '承認の記録がなく、後から確かめられない'); await s.click(t('追加', { exact: true, tag: '[role=dialog] button' })); await s.settle(700) }],
    ],
  },
  {
    id: 'gap-analysis', group, name: 'GAPの分析と対応表', menu: 'GAP（課題）', path: '/gap-items?tab=analysis',
    purpose: '課題の大きさを数字で比べ、どれから手をつけるかを決めます。',
    steps: [
      ['80/20分析をする', '件数と金額を入れると、影響の大きい順に並びます。', t('80/20分析', { tag: 'main button' })],
      ['ほかの見方で確かめる', '感度分析、ギャップ分析、漏れ分析があります。', t('感度分析', { tag: 'main button' })],
      ['対応表で抜けを見る', '現状・あるべき姿・差がそろっているかを確かめます。', t('課題一覧 / 対応表', { tag: 'main button' })],
    ],
    video: [
      ['「分析」を開くと、課題を影響の大きい順に並べられます。', async (s) => { await s.click(t('分析', { exact: true, tag: 'main button' })); await s.settle(500) }],
      ['件数と金額を入れると、順位とランクが計算されます。', ring(t('全体の'))],
      ['「対応表」では、書きかけの課題を見つけられます。', async (s) => { await s.click(t('課題一覧 / 対応表', { tag: 'main button' })); await s.settle(500) }],
    ],
  },
]
