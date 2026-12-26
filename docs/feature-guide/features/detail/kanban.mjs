import { go, l, pause, points, ring, t } from '../dsl.mjs'

const board = '/tasks?view=board'
const column = (text) => t(text, { exact: true, tag: 'main span', nth: 0 })
const card = (text) => t(text, { nth: 0 })
const option = (text) => t(text, { exact: true, tag: '[role=option]' })
const filter = (text) => t(text, { tag: 'main [role="combobox"]', nth: 0 })

const uses = points('看板を使う場面', ['朝の打ち合わせで、今日やることを決める', '止まっている仕事を、早めに見つける', '1人に仕事が集まりすぎていないかを見る'])

export default {
  purpose: 'タスクをカードにして、状態ごとの列に並べます。カードを動かすだけで、進み具合をみんなで共有できます。',
  chapters: [
    {
      title: '看板でできること',
      video: [
        ['看板の使い方を、くわしく説明します。', go(board)],
        ['看板は、やることをカードにして、進み具合の順に並べた画面です。', async (s) => { await s.trace([column('未対応'), column('処理中'), column('処理済'), column('完了')], { ms: 400, stay: 400 }) }],
        ['タスク管理に入れた内容が、そのままカードになります。', async (s) => { await s.trace([card('要件定義書の作成'), card('GAP分析と課題')], { ms: 450, stay: 500 }) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、朝の打ち合わせで、今日やることを決めるときです。', uses(1)],
        ['2つめは、止まっている仕事を、早めに見つけたいときです。', uses(2)],
        ['3つめは、1人に仕事が集まりすぎていないかを、見るときです。', uses(3)],
      ],
    },
    {
      title: '画面の読み方',
      video: [
        ['まず、画面の開き方と、読み方を、順に見ていきましょう。', async (s, ctx) => { await s.open(ctx.base); await s.settle(500) }],
        ['左のメニューの「推進」の中にある、「看板」を開きます。', async (s) => { await s.menu('看板') }],
        ['列は、左から、未対応、処理中、処理済、完了の4つです。', async (s) => { await s.trace([column('未対応'), column('処理中'), column('処理済'), column('完了')], { ms: 400, stay: 400 }) }],
        ['列の名前の横の数字は、カードの枚数です。', async (s) => { await s.look(column('未対応'), 1.8, { at: [2, 3] }); await s.ring(t('11', { exact: true, tag: 'main span', nth: 0 })) }],
        ['「処理中」の枚数が多いときは、手を広げすぎているのかもしれません。', async (s) => { await s.look(column('処理中'), 1.8, { at: [2, 3] }); await s.ring(column('処理中')) }],
        ['カードには、担当の人と期限、進み具合が書かれています。', async (s) => { await s.look(card('GAP分析と課題'), 1.8, { at: [0.5, 1.5] }); await s.ring(card('GAP分析と課題')) }],
      ],
    },
    {
      title: 'カードを動かす',
      video: [
        ['作業を始めたら、カードを動かします。', go(board)],
        ['発注担当の佐藤さんが、データの移し替えの計画に取りかかったとします。', async (s) => { await s.ring(card('マスタデータ移行計画の策定')) }],
        ['カードをつかんで、「処理中」の列に置きます。', async (s) => { await s.ring(null); await s.drag(card('マスタデータ移行計画の策定'), card('GAP分析と課題の優先順位付け'), { ms: 800 }); await s.settle(300) }],
        ['これだけで状態が変わり、保存されます。ほかの人の画面でも、同じ列に出ます。', async (s) => { await s.look(card('マスタデータ移行計画の策定'), 1.7); await s.ring(card('マスタデータ移行計画の策定')) }],
        ['作業が済んだら「処理済」、確認まで終わったら「完了」へ動かします。', async (s) => { await s.look(null); await s.trace([column('処理済'), column('完了')], { ms: 550, stay: 900 }) }],
        ['確認が残っている間は「処理済」に置いておくと、見てほしいことが伝わります。', async (s) => { await s.ring(column('処理済')) }],
        ['間違えて動かしたときは、元の列に戻せば大丈夫です。', async (s) => { await s.point(card('マスタデータ移行計画の策定'), { ms: 400 }); await s.drag(card('マスタデータ移行計画の策定'), card('発注案の自動作成'), { ms: 700 }); await s.settle(100) }],
        ['同じ列の中で、上下に並べ替えることはできません。', async (s) => { await s.trace([card('要件定義書の作成'), card('GAP分析と課題')], { ms: 500, stay: 600 }) }],
      ],
    },
    {
      title: '絞り込んで、くわしく見る',
      video: [
        ['カードが多いときは、上の欄で絞り込みます。', go(board)],
        ['担当で選ぶと、その人のカードだけが残ります。', async (s) => { await s.click(filter('すべての担当'), { ms: 450 }); await s.settle(100); await pause(200)(s); await s.click(option('佐藤 美咲'), { ms: 450 }); await s.settle(100) }],
        ['打ち合わせでは、1人ずつ切り替えながら話すと、見落としにくくなります。', async (s) => { await s.trace([column('未対応'), column('処理中')], { ms: 550, stay: 900 }) }],
        ['「クリア」を押すと、全員の分に戻ります。', async (s) => { await s.click(t('クリア', { tag: 'main button' }), { ms: 550 }) }],
        ['カードの名前を押すと、説明や、これまでのコメントを確かめられます。', async (s) => { await s.click(card('GAP分析と課題の優先順位付け'), { ms: 550 }); await s.settle(500) }],
        ['止まっている理由は、ここの「コメント」に残しておきましょう。', async (s) => { await s.point(l('コメントを入力'), { ms: 500 }); await s.ring(l('コメントを入力')) }],
      ],
    },
    {
      title: '続けるコツ',
      video: [
        ['最後に、続けるコツを2つお伝えします。', go(board)],
        ['1つめは、1人の「処理中」を、2枚か3枚までにすること。', ring(column('処理中'))],
        ['同時に進める数が少ないほうが、1つずつ終わらせやすくなります。', async (s) => { await s.trace([card('GAP分析と課題'), card('要件定義書の作成')], { ms: 550, stay: 700 }) }],
        ['新しい仕事に手を付ける前に、止まっているカードが無いかを見てください。', async (s) => { await s.trace([column('処理中'), column('未対応')], { ms: 550, stay: 700 }) }],
        ['2つめは、毎日同じ時間に、カードを動かすこと。', async (s) => { await s.trace([column('処理中'), column('処理済')], { ms: 550, stay: 500 }) }],
        ['看板の説明は、以上です。まずは、今やっている仕事のカードを動かしてみてください。', ring(card('要件定義書の作成'))],
      ],
    },
  ],
}
