import { button, c, go, pause, points, ring, t } from '../dsl.mjs'

/** 画面を開き、一覧の中身が出るまで待つ（読み込みの途中で操作を始めない）。 */
const ready = (s) => s.find(c('main input[type=checkbox]'), { timeout: 15000 })
const start = (path) => async (s, ctx) => { await go(path)(s, ctx); await ready(s); await s.settle(200) }

const side = (text) => t(text, { exact: true, tag: 'aside a, aside button, nav a, nav button' })
const check = (nth) => c('main input[type=checkbox]', { nth })
const option = (nth) => c('main label:has(input[type=checkbox]) span.font-medium', { nth })
const model = (key) => c(`#ai-model-${key}`)
const choice = (text) => t(text, { tag: '[role=option]' })

const uses = points('ナレッジ設定を使う場面', ['案件の始めに、料金のかけ方を決める', '読み取りが物足りず、モデルを替える'])
const tips = points('気をつけること', ['変えた設定が効くのは、次の取り込みから', '全員に効くので、変えたら仲間に知らせる'])

export default {
  purpose: '資料を取り込むときに、AIを使うかどうかと、使うモデルを決めます。料金の考え方と、保存のしかたも説明します。',
  chapters: [
    {
      title: 'ナレッジ設定でできること',
      video: [
        ['ナレッジ設定の使い方を、くわしく説明します。', start('/knowledge/settings')],
        ['資料を取り込むときに、AIをどう使うかを決める画面です。', async (s) => { await s.trace([option(0), option(1), model('knowledge-extract')], { ms: 600, stay: 500 }) }],
        ['AIに読ませると、資料の量に応じて料金がかかります。', async (s) => { await s.ring(c('main div.border-amber-300')) }],
        ['ここの設定は、この案件で取り込む人、全員に効きます。', async (s) => { await s.ring(c('main div:has(> div > div > label input[type=checkbox])', { nth: 0 })) }],
        ['使う場面は、2つあります。', uses(0)],
        ['1つめは、案件の始めに、料金のかけ方を決めるときです。', uses(1)],
        ['2つめは、読み取りの結果が物足りず、モデルを替えるときです。', uses(2)],
      ],
    },
    {
      title: 'AIを使うかどうか',
      video: [
        ['まず、AIを使うかどうかです。', go('')],
        ['左のメニューの「ナレッジ」にある、「ナレッジ設定」を開きます。', async (s) => { await s.menu('ナレッジ設定'); await ready(s) }],
        ['1番上に印があると、AIが資料の要約と、大事な言葉を取り出します。', async (s) => { await s.look(option(0), 1.7); await s.ring(option(0)) }],
        ['印を外すと、AIは使いません。文書や表の、文字だけが残ります。', async (s) => { await s.click(check(0), { ms: 700 }) }],
        ['その場合、画像や、紙を読み取った資料は、中身が残りません。', async (s) => { await s.ring(option(1)) }],
        ['発注業務の案件では、言葉のつながりも見たいので、印を戻します。', async (s) => { await pause(1500)(s); await s.click(check(0), { ms: 700 }) }],
        ['下の印は、画像の中の文字を読むためです。紙の資料が多い案件で使います。', async (s) => { await s.ring(option(1)) }],
        ['1回だけAIを使わないこともできます。資料を取り込む画面で選びます。', async (s) => { await s.look(null); await s.ring(side('ナレッジ取り込み')) }],
      ],
    },
    {
      title: '使うモデルを選ぶ',
      video: [
        ['次は、モデルを選びます。モデルは、AIの種類のことです。', start('/knowledge/settings')],
        ['「抽出に使うモデル」は、要約と、大事な言葉の取り出しに使います。', async (s) => { await s.look(model('knowledge-extract'), 1.7); await s.ring(model('knowledge-extract')) }],
        ['押すと、選べるモデルが、安い順に並びます。', async (s) => { await s.click(model('knowledge-extract'), { ms: 700 }); await s.settle(300) }],
        ['右の金額は、読む量と書く量、それぞれの料金の目安です。', async (s) => { await s.ring(choice('標準・バランス')) }],
        ['まずは「標準」で試し、読み落としが多ければ「高品質」に替えます。', async (s) => { await s.trace([choice('標準・バランス'), choice('高品質（$')], { ms: 900, stay: 900 }) }],
        ['選ぶと、すぐに保存されます。次の取り込みから、全員に反映されます。', async (s) => { await s.click(choice('標準・バランス'), { ms: 900 }); await s.settle(500); await s.ring(model('knowledge-extract')) }],
        ['その下は、資料の文字を、そのまま書き写すときのモデルです。', async (s) => { await s.ring(model('page-transcribe')) }],
      ],
    },
    {
      title: '取り込む量を決めて、保存する',
      video: [
        ['続いて、一度に取り込む量を決めます。', start('/knowledge/settings')],
        ['「1 バッチの最大ファイル数」は、1回で取り込める資料の数です。', async (s) => { await s.look(c('#max-files'), 1.6, { at: [0.35, 0.5] }); await s.ring(c('#max-files')) }],
        ['間違えて大量に入れると、料金も増えます。少なめが安心です。', async (s) => { await s.point(c('#max-files'), { ms: 900 }) }],
        ['ここでは、200を100に変えます。', async (s) => { await s.fill(c('#max-files'), '100', 200) }],
        ['モデル以外の設定は、「設定を保存」を押すまで残りません。', ring(button('設定を保存'))],
        ['押すと、画面の上に「設定を保存しました」と出ます。', async (s) => { await s.click(button('設定を保存'), { ms: 700 }); await s.settle(500); await s.look(null); await s.ring(t('設定を保存しました')) }],
      ],
    },
    {
      title: '気をつけること',
      video: [
        ['最後に、気をつけることを2つ紹介します。', start('/knowledge/settings')],
        ['1つめ。変えた設定が効くのは、これから取り込む資料です。', async (s) => { await tips(0)(s); await tips(1)(s) }],
        ['2つめ。設定は全員に効くので、変えたら、案件の仲間に知らせてください。', tips(2)],
        ['使った料金は、左のメニューの「AI使用量」で確かめられます。', async (s) => { await s.hideBoard(); await s.ring(side('AI使用量')) }],
        ['ナレッジ設定の説明は、以上です。まず、いまのモデルを確かめてみてください。', async (s) => { await s.ring(model('knowledge-extract')) }],
      ],
    },
  ],
}
