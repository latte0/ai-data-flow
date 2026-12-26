import { button, c, dialog, dialogButton, go, l, pause, points, t } from '../dsl.mjs'

const uses = points('画面の写しを使う場面', ['同じ絵を見ながら、画面の話をする', '業務フローの作業に、使う画面をつなぐ'])

const page = (slug) => t(slug, { exact: true, tag: 'main section span' })
const picture = (slug) => c(`main section img[alt="${slug}"]`)
const node = (text) => t(text, { tag: '.react-flow__node' })
const caption = c('[role="dialog"] input[placeholder^="empty"]')

export default {
  purpose: 'システムの画面の写しを、ページごとに集めておく場所です。打ち合わせや、業務フローの説明に使えます。',
  chapters: [
    {
      title: 'ページ別スクリーンショットでできること',
      video: [
        ['ページ別スクリーンショットの使い方を、くわしく説明します。', go('')],
        ['左のメニューから「ページ別スクリーンショット」を開きます。', async (s) => { await s.menu('ページ別スクリーンショット') }],
        ['システムの画面の写しを、ページごとに集めておく場所です。', async (s) => { await s.trace([c('main section img', { nth: 0 }), c('main section img', { nth: 1 })], { ms: 900, stay: 600 }) }],
        ['使う場面は、主に2つです。', uses(0)],
        ['1つめは、同じ絵を見ながら、画面の話をするときです。', uses(1)],
        ['言葉だけの説明より、どの欄の話なのかが、そろいやすくなります。', pause(3000)],
        ['2つめは、業務フローの作業に、使う画面をつなぐときです。', uses(2)],
      ],
    },
    {
      title: '画面の見方',
      video: [
        ['まず、画面の見方です。', go('/page-screenshots')],
        ['写しは、ページごとにまとまります。黒い印は、URLの後ろの部分です。', async (s) => { await s.look(page('/inventory'), 1.6, { at: [2, 2] }); await s.ring(page('/inventory')) }],
        ['画像の左上の小さな文字は、どこから入れた画像かを表します。', async (s) => { await s.ring(c('main section img + span', { nth: 0 })) }],
        ['写しの下には、短い説明が出ます。', async (s) => { await s.ring(t('在庫一覧', { nth: 0 })) }],
        ['画像を押すと、大きく表示されます。細かい文字も確かめられます。', async (s) => { await s.look(null); await s.click(c('main section img', { nth: 0 }), { ms: 700 }) }],
        ['見終わったら、右上の印で閉じます。', async (s) => { await pause(500)(s); await s.click(c('[role="dialog"] button', { nth: -1 }), { ms: 700 }) }],
      ],
    },
    {
      title: '写しを追加する',
      video: [
        ['では、発注を承認する画面の写しを、1枚足してみます。', go('/page-screenshots')],
        ['「追加」を押します。', async (s) => { await s.click(t('追加', { exact: true, tag: 'main button' }), { ms: 700 }); await s.look(dialog, 1.4) }],
        ['入れるものは、手元の画像、画像のURL、Figmaのリンクから選べます。', async (s) => { await s.click(c('[role="dialog"] [role="combobox"]'), { ms: 700 }); await pause(1600)(s); await s.click(t('画像URLリンク', { tag: '[role="option"]' }), { ms: 600 }) }],
        ['ページの欄には、URLの後ろの部分を書きます。', async (s) => { await s.fill(l('/orders/list'), '/orders/approve', 90) }],
        ['同じページの名前にそろえると、写しが1つの所にまとまります。', async (s) => { await s.ring(l('/orders/list')) }],
        ['説明には、どんなときの画面かを書きます。', async (s) => { await s.ring(null); await s.fill(caption, '承認する前の画面', 110) }],
        ['画像のURLを入れて、「追加」を押します。', async (s) => { await s.fill(l('shot.png'), 'https://images.example.com/orders-approve.png', 12); await s.click(dialogButton('追加'), { ms: 500 }); await s.look(null) }],
        ['お客様の名前や金額が写っていないか、入れる前に確かめてください。', async (s) => { await s.ring(page('/orders/approve')); await pause(1600)(s); await s.trace([c('main section img[alt="承認する前の画面"]')], { ms: 800 }) }],
      ],
    },
    {
      title: '業務フローとつなぐ、まとめて取り込む',
      video: [
        ['集めた写しは、業務フローからも使えます。', async (s, ctx) => { await s.open(`${ctx.base}/flows/${ctx.asis}`); await s.settle(400) }],
        ['図の作業を選び、右の欄の「画面を紐づける」から、ページを選びます。', async (s) => { await s.click(node('在庫数を目視確認'), { ms: 700 }); await s.look(t('画面を紐づける', { nth: 0 }), 1.6); await s.ring(t('画面を紐づける', { nth: 0 })) }],
        ['つなぐと、その作業でどの画面を使うのかを、業務フローの上で確かめられます。', async (s) => { await s.ring(null); await s.click(t('画面を紐づける', { nth: 0 }), { ms: 500 }); await pause(600)(s); await s.ring(t('/inventory', { nth: 0 })) }],
        ['GitHubを使っていれば、写しをまとめて取り込むこともできます。', async (s, ctx) => { await s.look(null); await s.open(`${ctx.base}/page-screenshots`) }],
        ['画像の置き場所に決まりがあるので、「配置ガイド」で確かめます。', async (s) => { await s.click(t('配置ガイド', { tag: 'main button' }), { ms: 800 }) }],
        ['この取り込みでは、GitHubで消した画像は、ここからも消えます。', async (s) => { await s.ring(t('上の「GitHubから取り込む」を押すか', { tag: 'main p' })) }],
      ],
    },
    {
      title: '使うときのコツ',
      video: [
        ['最後に、使うときのコツです。', go('/page-screenshots')],
        ['画面が変わったら、写しも新しくします。古いままだと、話が食い違います。', async (s) => { await s.trace([c('main section img', { nth: 0 }), c('main section img', { nth: 1 })], { ms: 900, stay: 900 }) }],
        ['入力する前と後、エラーが出たときなど、場面を分けて残すと役に立ちます。', async (s) => { await s.ring(page('/orders/approve')) }],
        ['要らなくなった写しは、画像に出るごみ箱の印で消せます。元には戻せません。', async (s) => { await s.look(c('main section img', { nth: 0 }), 1.6); await s.point(c('main section img', { nth: 0 }), { ms: 600 }); await s.ring(l('削除', { nth: 0 })) }],
        ['ページ別スクリーンショットの説明は、以上です。よく使う画面を1枚、足してみてください。', async (s) => { await s.look(null); await s.ring(t('追加', { exact: true, tag: 'main button' })) }],
      ],
    },
  ],
}
