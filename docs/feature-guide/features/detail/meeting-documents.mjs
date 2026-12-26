import { c, go, l, pause, ring, t } from '../dsl.mjs'

const folder = (name) => t(name, { exact: true, tag: 'main button span', nth: 0 })
const plus = l('発注DX週次定例 にドキュメントを作成')
const inside = t('共同編集（内）', { tag: 'main button' })
const google = t('Google', { exact: true, tag: 'main button' })
const create = t('作成', { exact: true, tag: 'main button' })
const doc = (name) => t(name, { exact: true, tag: 'main li button' })
const address = t('gserviceaccount.com', { tag: 'code' })
const paper = c('main .ProseMirror')
const tool = (name) => l(name, { within: 'main' })
const link = l('（ドキュメント / スライド')

export default {
  purpose: '会議ごとに、資料や議事録の文書をまとめて置きます。画面の中で書く方法と、Googleの文書をつなぐ方法を説明します。',
  // つないでいない Google の文書は、タブの一覧を読めないという返事になる（画面の動きには関係しない）
  expected: ['meeting-documents', 'drive/auth-url'],
  chapters: [
    {
      title: 'ミーティングドキュメントでできること',
      video: [
        ['ミーティングドキュメントの使い方を、くわしく説明します。', go('/meeting-documents')],
        ['会議で使う文書を、会議ごとにまとめて置く画面です。', async (s) => { await s.trace([folder('発注DX週次定例'), folder('月次ステアリングレビュー')], { ms: 800, stay: 500 }) }],
        ['左に会議の名前が並び、選んだ文書が右に開きます。', async (s) => { await s.point(folder('発注DX週次定例'), { ms: 600 }); await pause(700)(s); await s.point(t('左からドキュメントを選ぶか', { nth: 0 }), { ms: 900 }) }],
        ['決まったことの記録は、「実会議」という画面に残します。', async (s) => { await s.point(folder('月次ステアリングレビュー'), { ms: 900 }) }],
        ['こちらは、配る資料や下書きのように、自由な形で書きたいときに使います。', async (s) => { await s.trace([folder('発注DX週次定例'), folder('月次ステアリングレビュー')], { ms: 900, stay: 700 }) }],
      ],
    },
    {
      title: '文書を作る',
      video: [
        ['まず、画面の中で書く文書を作ってみましょう。', async (s, ctx) => { await s.open(ctx.base) }],
        ['左のメニューから「ミーティングドキュメント」を開きます。', async (s) => { await s.menu('ミーティングドキュメント') }],
        ['使いたい会議の名前の右にある、足し算の印を押します。', async (s) => { await s.click(plus, { ms: 900 }); await s.settle(100) }],
        ['作り方は2つあります。ここでは「共同編集」を選びます。', async (s) => { await s.look(inside, 1.8, { at: [1.6, 1] }); await s.ring(inside) }],
        ['1つの文書を、何人かで同時に書ける形です。', async (s) => { await s.point(inside, { ms: 800 }) }],
        ['名前を入れて、「作成」を押します。', async (s) => { await s.fill(l('タイトル'), '第5回の配布資料', 60); await s.click(create, { ms: 500 }); await s.look(null) }],
      ],
    },
    {
      title: '文書を書く',
      video: [
        ['右側に、書くための場所が開きました。', null],
        ['見出しを付けると、長い文書でも読みやすくなります。', async (s) => { await s.click(paper, { dx: 0.1, dy: 0.1, ms: 700 }); await s.look(tool('見出し2'), 1.6, { at: [6, 3] }); await s.click(tool('見出し2'), { ms: 500 }); await s.type('今日決めること', 110) }],
        ['続けて、話すことを箇条書きにします。', async (s) => { await s.press('Enter'); await s.click(tool('箇条書き'), { ms: 600 }); await s.type('試しに使う商品', 90); await s.press('Enter'); await s.type('仕入先への連絡', 90) }],
        ['書いた内容は、自動で保存されます。保存のボタンはありません。', async (s) => { await s.look(null); await s.ring(t('自動保存', { exact: true, tag: 'main span', nth: 0 })) }],
        ['文書の名前は、上の欄で書き直せます。', ring(l('ドキュメント名'))],
        ['左の一覧では、会議の名前の下に、作った文書が並びます。', ring(doc('第5回の配布資料'))],
      ],
    },
    {
      title: 'Googleの文書をつなぐ',
      video: [
        ['Googleで作った資料があるときは、つなぐだけで済みます。', null],
        ['初めに、上の枠にあるアドレスを確かめます。', async (s) => { await s.point(address, { ms: 800 }); await s.ring(address) }],
        ['Googleの資料の「共有」の画面で、このアドレスを「閲覧者」として加えます。', async (s) => { await s.point(address, { ms: 500 }); await pause(1500)(s); await s.ring(t('アドレスをコピー', { tag: 'main button' })) }],
        ['見るだけの権限なので、資料が書き換わる心配はありません。', async (s) => { await s.point(t('閲覧者', { nth: 0 }), { ms: 800 }) }],
        ['文書のほかに、スライドや表計算の資料も、同じ方法でつなげます。', async (s) => { await s.point(t('スプレッドシートを読み込むには', { nth: 0 }), { ms: 900 }) }],
        ['次に、同じ印を押して、今度は「Google」を選びます。', async (s) => { await s.click(plus, { ms: 900 }); await s.settle(100); await s.click(google, { ms: 800 }) }],
        ['名前を入れて「作成」を押します。', async (s) => { await s.fill(l('タイトル'), '在庫連携の資料', 60); await s.click(create, { ms: 500 }); await s.settle(200) }],
        ['右側の上の欄に、資料のアドレスを貼ると、この画面で読めるようになります。', async (s) => { await s.point(link, { ms: 800 }); await s.ring(link) }],
        ['貼ると出てくる「本文を取り込む」を押すと、中の文章も、検索の対象にできます。', async (s) => { await s.point(t('本文を取り込む', { nth: 0 }), { ms: 800 }) }],
      ],
    },
    {
      title: '気をつけること',
      video: [
        ['最後に、気をつけることを2つお話しします。', null],
        ['1つめは、「会議マスタ」に会議が無いと、文書を作れないことです。', async (s) => { await s.trace([folder('発注DX週次定例'), folder('月次ステアリングレビュー')], { ms: 800, stay: 600 }) }],
        ['2つめは、文書を消すときです。名前の右のごみ箱を押すと、元には戻せません。', async (s) => { await s.point(doc('在庫連携の資料'), { ms: 700 }); await pause(900)(s); await s.ring(l('削除', { within: 'main li', nth: 0 })) }],
        ['Googleの資料をつないだ文書なら、消しても、元の資料は残ります。', async (s) => { await s.point(doc('在庫連携の資料'), { ms: 900 }) }],
        ['ミーティングドキュメントの説明は、以上です。次の会議の資料から置いてみてください。', async (s) => { await s.trace([folder('発注DX週次定例'), doc('在庫連携の資料')], { ms: 800, stay: 600 }) }],
      ],
    },
  ],
}
