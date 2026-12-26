import { c, dialogButton, l, pause, ring, t } from '../dsl.mjs'

const link = (text) => t(text, { nth: 0, tag: 'main a' })
const row = (text) => t(text, { nth: 0, tag: 'main tr' })
const flowCard = t('発注業務（あるべき）', { nth: 0, tag: 'main button' })
const head = (text) => t(text, { nth: 0, tag: 'main th' })
const flows = t('TOBE業務フロー', { nth: 0, tag: 'main h2' })
const visions = t('あるべき姿・打ち手', { nth: 0, tag: 'main h2' })
const steps = t('段階設計', { nth: 0, tag: 'main h2' })
/** 行を押すと開く、編集の画面の欄。 */
const field = (name) => c(`textarea[placeholder="${name}"]`, { nth: 0 })

export default {
  purpose: '目指す仕事の姿と、そこへ向かう打ち手を、1つの画面にまとめます。書き方と、段階に分ける考え方を説明します。',
  chapters: [
    {
      title: 'TOBE管理でできること',
      video: [
        ['TOBE管理の使い方を、くわしく説明します。', async (s, ctx) => { await s.open(ctx.base) }],
        ['TOBEとは、これから目指す、仕事のあるべき姿のことです。', async (s) => { await s.menu('TOBE管理') }],
        ['課題を見つけた後で、どう変えたいかを決めるときに使います。', async (s) => { await s.trace([flowCard], { ms: 900, stay: 900 }) }],
        ['今の姿と並べておくと、何を変えるのかを、説明しやすくなります。', async (s) => { await s.trace([flowCard, row('ハンディ検品')], { ms: 900, stay: 700 }) }],
        ['この画面は、上から順に、3つの部分に分かれています。', async (s) => { await s.ring(flows) }],
        ['いちばん上が、目指す仕事の流れを描いた図です。', async (s) => { await s.ring(flowCard) }],
        ['その下に、あるべき姿と打ち手の表、進める段階の表が続きます。', async (s) => { await s.ring(visions); await pause(1800)(s); await s.ring(steps) }],
      ],
    },
    {
      title: '目指す流れを図にする',
      video: [
        ['まず、目指す流れの図から見ていきます。', async (s, ctx) => { await s.open(`${ctx.base}/tobe`) }],
        ['図は、発注や在庫のような、「領域」ごとに分かれて並びます。', async (s) => { await s.ring(t('領域を管理', { nth: 0, tag: 'main a, main button' })) }],
        ['1枚ごとに、もとになった今の流れを、「対応ASIS」で選んでおけます。', async (s) => { await s.look(c('main select', { nth: 0 }), 1.6); await s.ring(c('main select', { nth: 0 })) }],
        ['選んであると、「比較」から、変わる前と後を見比べられます。', async (s) => { await s.ring(link('比較')); await pause(800)(s); await s.look(null); await s.click(link('比較'), { ms: 600 }); await s.settle(500) }],
        ['新しい図は、「あるべき姿を追加」から作ります。', async (s, ctx) => { await s.look(null); await s.open(`${ctx.base}/tobe`); await s.click(t('あるべき姿を追加', { nth: 0, tag: 'main button' }), { ms: 700 }); await s.settle(200) }],
        ['名前を入れて「作成して開く」を押すと、図を描く画面に移ります。', async (s) => { await s.look(l('仕入先発注（あるべき姿）'), 1.4); await s.fill(l('仕入先発注（あるべき姿）'), '検収業務（あるべき姿）', 80); await s.ring(dialogButton('作成して開く')) }],
        ['いきなり細かく描かず、大きな流れから始めるのがおすすめです。', async (s) => { await s.look(null); await s.press('Escape'); await s.settle(200); await s.trace([flowCard], { ms: 800, stay: 700 }) }],
      ],
    },
    {
      title: 'あるべき姿と打ち手を書く',
      video: [
        ['次は、図の下にある表です。', async (s, ctx) => { await s.press('Escape'); await s.open(`${ctx.base}/tobe`) }],
        ['発注、在庫、検収のように、仕事ごとに1行ずつ書きます。', async (s) => { await s.look(row('ハンディ検品'), 1.2); await s.ring(row('ハンディ検品')) }],
        ['新しい行は、「行を追加」から作れます。', async (s) => { await s.look(null); await s.ring(t('行を追加', { nth: 0, tag: 'main button' })) }],
        ['行を押すと、編集の画面が開きます。', async (s) => { await s.look(null); await s.click(row('ハンディ検品'), { ms: 800 }); await s.settle(300) }],
        ['「あるべき姿」には、仕事がどうなっていたいかを書きます。', async (s) => { await s.look(field('あるべき姿'), 1.5); await s.ring(field('あるべき姿')) }],
        ['「打ち手」には、そのために何をするかを書きます。', ring(field('打ち手'))],
        ['先に姿を決めると、道具を入れること自体が、目的になりにくくなります。', async (s) => { await s.trace([field('あるべき姿'), field('打ち手')], { ms: 800, stay: 700 }) }],
        ['「期待効果」は、後で比べられるように、数字で書くのがおすすめです。', async (s) => { await s.fill(field('期待効果'), '在庫の数え直しが、月8時間から2時間になる', 70) }],
        ['書き終えたら「保存」を押します。押さずに閉じると、残りません。', async (s) => { await s.look(null); await s.click(t('保存', { exact: true, nth: -1, tag: 'button' }), { ms: 900 }); await s.settle(300) }],
        ['打ち手が浮かばないときは、「打ち手ツリー」から、課題ツリーを開けます。', async (s) => { await s.look(t('打ち手ツリー', { nth: 0, tag: 'main a, main button' }), 1.5); await s.ring(t('打ち手ツリー', { nth: 0, tag: 'main a, main button' })) }],
        ['原因から考えた打ち手を、この表に書き写しておきましょう。', async (s) => { await s.look(null); await s.trace([head('打ち手'), row('ハンディ検品')], { ms: 800, stay: 600 }) }],
      ],
    },
    {
      title: '進める段階に分ける',
      video: [
        ['最後の表で、打ち手を、進める時期ごとに分けます。', async (s, ctx) => { await s.open(`${ctx.base}/tobe`) }],
        ['3か月、1年、3年のように、近いものから並べます。', async (s) => { await s.scroll(visions, 1400); await s.settle(200); await s.ring(head('フェーズ')) }],
        ['「紐づく打ち手」で、上の表のどの打ち手なのかを選んであります。', async (s) => { await s.look(head('紐づく打ち手'), 1.5, { at: [0.5, 3] }); await s.ring(head('紐づく打ち手')) }],
        ['費用と、効果が出るまでの期間も書いて、始める順番を考えます。', async (s) => { await s.look(head('実装コスト'), 1.5, { at: [0.6, 3] }); await s.trace([head('実装コスト'), head('回収期間')], { ms: 700, stay: 600 }) }],
        ['「スコープ判断」には、今回どこまでやるかを書いておきます。', ring(head('スコープ判断'))],
        ['効果が大きくても、時間のかかるものは、小さく分けて始めましょう。', async (s) => { await s.look(null); await s.ring(row('在庫データ連携IF')) }],
        ['ここに書いた内容は、「ロードマップ」にも、カードで並びます。', async (s, ctx) => { await s.look(null); await s.open(`${ctx.base}/roadmap`); await s.trace([t('在庫データ連携IF', { nth: 0 })], { ms: 800 }) }],
        ['TOBE管理の説明は、以上です。', async (s, ctx) => { await s.open(`${ctx.base}/tobe`) }],
        ['まずは、変えたい仕事を1つ選んで、目指す姿を書いてみてください。', async (s) => { await s.point(row('ハンディ検品')); await s.ring(visions) }],
      ],
    },
  ],
}
