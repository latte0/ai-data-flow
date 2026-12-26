import { button, c, go, l, pause, points, ring, t } from '../dsl.mjs'

const uses = points('リソース履歴を使う場面', ['受け取った資料の要点を、すぐに読む', '出られなかった会議の話を、後から追う', '資料がいつ届いたのかを確かめる'])
const word = l('受信履歴を検索')
const kind = l('リソース種別')
const item = (text) => l(text)
const detail = c('main aside')
const inDetail = (text) => t(text, { tag: 'main aside p, main aside h2, main aside dt, main aside span' })

export default {
  purpose: '外から届いた文書や、会議の録画の記録を、1か所で探して読み返せます。探し方と、中身の読み方を説明します。',
  chapters: [
    {
      title: 'リソース履歴でできること',
      video: [
        ['リソース履歴の使い方を、くわしく説明します。', go('/knowledge/resource-history')],
        ['リソース履歴は、外から届いた資料の記録を、まとめて読み返す画面です。', ring(t('リソース履歴', { tag: 'main h1' }))],
        ['文書のほか、会議の録画の内容も、文章になって並びます。', async (s) => { await s.trace([item('在庫データ項目定義書'), item('発注DX週次定例')], { ms: 700, stay: 600 }) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、受け取った資料の要点を、すぐに読みたいときです。', uses(1)],
        ['2つめは、出られなかった会議の話を、後から追うときです。', uses(2)],
        ['3つめは、資料がいつ届いたのかを、確かめるときです。', uses(3)],
      ],
    },
    {
      title: '一覧の読み方',
      video: [
        ['では、一覧の読み方です。どこを見れば、何の資料か分かるのかを説明します。', async (s, ctx) => { await s.open(ctx.base); await s.settle(300) }],
        ['左のメニューの「ナレッジ」にある、「リソース履歴」を開きます。', async (s) => { await s.menu('リソース履歴') }],
        ['1つの枠が、1つの資料です。新しい順に、上から並びます。', async (s) => { await s.look(item('仕入先EDI対応調査'), 1.6); await s.trace([item('在庫データ項目定義書'), item('仕入先EDI対応調査')], { ms: 500, stay: 300 }) }],
        ['名前の下にあるのが、種別です。文書なのか、録画なのかが分かります。', ring(t('文書', { exact: true, tag: 'main button span', nth: 1 }))],
        ['「添付あり」の印は、文章のほかに、動画などのファイルがあるという意味です。', async (s) => { await s.look(item('発注DX週次定例'), 1.6); await s.ring(t('添付あり', { exact: true, tag: 'main button span' })) }],
        ['記録は、つないであるサービスから届きます。空のときは、管理の担当者に確かめましょう。', async (s) => { await s.look(null); await s.ring(t('件表示', { tag: 'main span' })) }],
      ],
    },
    {
      title: '探して、中身を読む',
      video: [
        ['次は、資料を探します。仕入先とのやりとりを、どう変えるのかを調べます。', null],
        ['上の欄に「仕入先」と入れて、「検索」を押します。', async (s) => { await s.fill(word, '仕入先', 250); await s.click(button('検索'), { ms: 500 }); await s.settle(200) }],
        ['資料の名前と、本文の両方から探します。文書と録画が、1つずつ見つかりました。', async (s) => { await s.trace([item('仕入先EDI対応調査'), item('発注DX週次定例')], { ms: 800, stay: 700 }) }],
        ['押すと、右側に中身が出ます。まず、調査の文書を読みます。', async (s) => { await s.click(item('仕入先EDI対応調査'), { ms: 800 }); await s.settle(150); await s.look(detail, 1.7, { at: [0.5, 0.4] }) }],
        ['仕入先12社のうち、4社はFAXを続ける、と書いてあります。', ring(inDetail('仕入先12社の対応状況'))],
        ['「発生日時」を見ると、いつの資料なのかが分かります。', ring(inDetail('発生日時'))],
        ['続けて録画も開くと、会議で何が決まったのかまで、つなげて読めます。', async (s) => { await s.look(null); await s.click(item('発注DX週次定例'), { ms: 800 }); await s.settle(100); await s.look(detail, 1.7, { at: [0.5, 0.4] }) }],
      ],
    },
    {
      title: '種別や期間で絞る',
      video: [
        ['記録が増えてきたら、種別や期間で絞ると、早く見つかります。', async (s, ctx) => { await s.open(`${ctx.base}/knowledge/resource-history`) }],
        ['「リソース種別」で「録画」を選ぶと、会議の記録だけになります。', async (s) => { await s.ring(kind); await pause(900)(s); await s.choose(kind, '録画'); await s.settle(300) }],
        ['かっこの数字は、その種別の件数です。', ring(kind)],
        ['期間は、「今日」「過去7日」「過去30日」から選べます。', async (s) => { await s.trace([l('今日'), l('過去7日'), l('過去30日')], { ms: 500, stay: 400 }) }],
        ['条件は重ねて効きます。見つからないときは、「すべて」に戻してください。', async (s) => { await s.choose(kind, 'すべて'); await s.settle(200); await s.ring(l('すべて')) }],
      ],
    },
    {
      title: '役立てるコツ',
      video: [
        ['最後に、役立てるコツを紹介します。', null],
        ['元のファイルは、この画面からは開けません。元の置き場所で開いてください。', async (s) => { await s.click(item('在庫データ項目定義書'), { ms: 800 }); await s.settle(150); await s.ring(detail) }],
        ['チャットの発言は、ここではなく、隣の「チャット履歴」に入ります。', ring(t('チャット履歴', { exact: true, tag: 'aside a' }))],
        ['繰り返し使う資料は、「フォルダ」の画面で分けておくと、探しやすくなります。', ring(t('フォルダ', { exact: true, tag: 'aside a' }))],
        ['リソース履歴の説明は、以上です。まず、最近の会議の記録を開いてみてください。', ring(null)],
      ],
    },
  ],
}
