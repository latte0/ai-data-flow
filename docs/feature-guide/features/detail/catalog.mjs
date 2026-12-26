import { c, dialog, dialogButton, l, pause, points, t } from '../dsl.mjs'

/** 表の一覧。カードは、画面に出る表の名前で探す。 */
const card = (name) => t(name, { exact: true, tag: 'main .grid h3, main .grid [class*="text-lg"]' })
const tool = (text) => t(text, { tag: 'main button' })
/** 表の中の、項目1つ分の囲み。 */
const row = (nth) => c('main .space-y-4 > div.border.rounded-lg', { nth })
const edit = (nth) => t('編集', { exact: true, tag: 'main button', nth })
/** 項目を直す小さな画面で、「主キー」などの印を付ける欄。 */
const check = (text) => t(text, { tag: '[role="dialog"] label' })

const uses = points('データカタログを使う場面', ['今のシステムに、何が入っているかを調べる', '項目の意味を、関係者の間でそろえる', '新しいシステムの、データの入れ物を設計する'])
const ways = points('表の登録のしかた', ['設計の資料を貼り付けて、AIに読み取らせる', '決まった形のファイルを読み込む', '「テーブル追加」で、1つずつ手で足す'])

/** 拡大中に画面の外の要素を探しても、字幕ごと横にずれないようにする。 */
const steady = (s) => s.page.addStyleTag({ content: 'html{overflow:hidden}body{position:fixed;overflow:clip}' })

export default {
  purpose: 'データの表と、項目の意味をまとめる辞書です。登録のしかたから、意味の書き方、ほかの画面とのつながりまで説明します。',
  chapters: [
    { title: 'データカタログでできること', video: [
      ['データカタログの使い方を、くわしく説明します。', async (s, ctx) => { await steady(s); await s.open(`${ctx.base}/catalog`) }],
      ['データカタログは、データの表と、その項目の意味をまとめた、辞書のような画面です。', async (s) => { await s.scroll(c('main h1'), 420, 900); await s.trace([card('在庫'), card('商品'), card('発注明細')], { ms: 700, stay: 400 }) }],
      ['システムの中のデータは、短い英語の名前が多く、名前だけでは意味が分かりにくいものです。', async (s) => { await s.look(t('purchase_order_lines', { tag: 'main code' }), 2); await s.ring(t('purchase_order_lines', { tag: 'main code' })) }],
      ['そこで、日本語の名前と説明を付けて、誰でも確かめられるようにします。', async (s) => { await s.ring(t('発注明細を管理するテーブル')) }],
      ['使う場面は、大きく3つあります。', async (s) => { await uses(0)(s); await s.look(null) }],
      ['1つめは、今のシステムに、何が入っているかを調べるときです。', uses(1)],
      ['2つめは、項目の意味を、関係者の間でそろえるときです。', uses(2)],
      ['3つめは、新しいシステムの、データの入れ物を設計するときです。', uses(3)],
    ] },
    { title: '画面の読み方', video: [
      ['次は、画面の読み方です。', async (s, ctx) => { await s.open(ctx.base) }],
      ['左のメニューから「データカタログ」を開きます。', async (s) => { await s.menu('データカタログ'); await s.find(l('テーブルを検索'), { timeout: 15000 }) }],
      ['カード1枚が、「テーブル」、つまり表1つです。Excelのシート1枚に当たります。', async (s) => { await s.scroll(c('main h1'), 420, 700); await s.ring(c('main .grid > a', { nth: 0 })) }],
      ['「カラム」は、表の項目のことです。シートなら、見出しの列に当たります。', async (s) => { await s.look(t('3 カラム'), 2); await s.ring(t('3 カラム')) }],
      ['下の2つの欄は、ほかの画面とのつながりです。最後に説明します。', async (s) => { await s.look(c('main .grid > a', { nth: 0 }), 1.6, { at: [0.8, 0.8] }); await s.ring(c('main .grid > a .border-t', { nth: 0 })) }],
      ['表が増えたら、上の欄に、名前や説明の一部を入れて探します。', async (s) => { await s.look(null); await s.fill(l('テーブルを検索'), '発注', 160); await s.settle(200) }],
      ['確かめたら、欄を空に戻しておきます。', async (s) => { await s.fill(l('テーブルを検索'), '', 0); await s.press('Backspace'); await s.settle(200) }],
    ] },
    { title: '項目の意味を書く', video: [
      ['では、「在庫」の表を開いて、意味を書いてみます。', async (s, ctx) => { await s.open(`${ctx.base}/catalog`) }],
      ['カードを押すと、項目の一覧が出ます。', async (s) => { await s.click(card('在庫'), { ms: 800 }); await s.settle(500); await s.ring(t('カラム一覧', { tag: 'main h3, main div' })) }],
      ['鎖の印は、ほかの表の番号を指す項目です。ここでは、どの商品の在庫かを示します。', async (s) => { await s.look(row(0), 1.7, { at: [0.2, 0.4] }); await s.ring(l('Foreign Key')) }],
      ['「有効在庫」は、人によって考えが分かれやすい言葉です。「編集」を押します。', async (s) => { await s.look(null); await s.ring(row(1)); await pause(1700)(s); await s.ring(null); await s.click(edit(1), { ms: 800 }); await s.settle(200) }],
      ['「表示名」は、画面に出る日本語の名前です。元の英語の名前は、そのまま残ります。', async (s) => { await s.look(dialog, 1.35, { at: [0.5, 0.3] }); await s.ring(c('#column-display-name')) }],
      ['「説明」に、何を含み、何を含まないかまで書きます。', async (s) => { await s.fill(c('#column-description'), '倉庫にある数から、出荷待ちの数を引いたもの。入荷予定は含まない', 60) }],
      ['「データ型」は、入る値の種類です。数なのか、文字なのか、日付なのかを表します。', async (s) => { await s.ring(c('#column-data-type')) }],
      ['「保存」を押すと、一覧の項目の下に、説明が出ます。', async (s) => { await s.look(null); await s.click(dialogButton('保存'), { ms: 500 }); await s.settle(300); await s.look(row(1), 1.7, { at: [0.2, 0.5] }); await s.ring(row(1)) }],
      ['書く前に、購買部と倉庫で、数え方が同じかを確かめておくと安心です。', async (s) => { await pause(600)(s); await s.trace([row(1)], { ms: 900 }) }],
      ['言葉の意味が決まっていると、数字の食い違いを、早い段階で見つけやすくなります。', async (s) => { await s.look(null); await s.trace([row(0), row(1), row(2)], { ms: 700, stay: 500 }) }],
    ] },
    { title: '誰が使うかを決める', video: [
      ['項目ごとに、誰が何をするのかも登録できます。', async (s) => { await s.look(null) }],
      ['在庫では、購買部が見て、倉庫が見直す、と決まっています。', async (s) => { await s.look(row(0), 1.6, { at: [0.2, 0.5] }); await s.trace([t('購買部', { tag: 'main span' }), t('倉庫', { tag: 'main span' })], { ms: 800, stay: 600 }) }],
      ['足すときは、「CRUD追加」を押して、操作と、担当するロールを選びます。', async (s) => { await s.look(null); await s.click(t('CRUD追加', { tag: 'main button', nth: 1 }), { ms: 800 }); await s.settle(200); await s.look(dialog, 1.3); await s.trace([t('操作タイプ', { tag: '[role="dialog"] label' }), t('ロール', { exact: true, tag: '[role="dialog"] label' })], { ms: 600, stay: 400 }) }],
      ['「どのように操作するか」には、「棚卸しの後に直す」のように、場面を書いておきます。', async (s) => { await s.ring(t('どのように操作するか', { tag: '[role="dialog"] label' })) }],
      ['ロールは、部署や担当のことです。ここで登録した内容は、CRUD表にも出ます。', async (s) => { await pause(1500)(s); await s.look(null); await s.press('Escape'); await s.settle(100); await s.ring(t('CRUD操作', { exact: true })) }],
    ] },
    { title: '表を登録する', video: [
      ['続いて、表の登録です。', async (s, ctx) => { await s.open(`${ctx.base}/catalog`) }],
      ['よく使うのは、次の3つです。1つめは、設計の資料を貼り付けて、AIに読み取らせること。', async (s) => { await ways(1)(s) }],
      ['2つめは、決まった形のファイルを読み込むこと。3つめは、手で1つずつ足すことです。', async (s) => { await ways(2)(s); await pause(3200)(s); await ways(3)(s) }],
      ['手で足すなら、「テーブル追加」を押します。', async (s) => { await s.hideBoard(); await s.click(tool('テーブル追加'), { ms: 800 }); await s.settle(200); await s.look(dialog, 1.4) }],
      ['「テーブル名」は英字、「表示名」は日本語です。返品の表を作ってみます。', async (s) => { await s.fill(c('#name'), 'returns', 90); await s.fill(c('#displayName'), '返品', 120) }],
      ['何を入れる表なのか、説明も書いて、「作成」を押します。', async (s) => { await s.fill(c('#description'), '不良品を仕入先に返した記録', 70); await s.click(dialogButton('作成'), { ms: 600 }); await s.settle(300) }],
      ['カードができました。ただ、この画面からは、項目を1つずつは足せません。', async (s) => { await s.look(null); await s.scroll(c('main h1'), 1500, 800); await s.ring(c('main .grid > a:has(code)', { nth: 5 })) }],
      ['項目までまとめて登録するなら、右上の、ファイルを読み込むボタンが向いています。', async (s) => { await s.scroll(c('main h1'), -2500, 700); await s.click(tool('CSVインポート'), { ms: 700 }); await s.settle(200) }],
      ['見本のファイルをダウンロードして、Excelで書き足してから、読み込みます。', async (s) => { await s.look(dialog, 1.3); await s.ring(dialogButton('ダウンロード')); await pause(1800)(s); await s.ring(t('CSVファイルを選択', { tag: '[role="dialog"] label' })) }],
    ] },
    { title: 'AIで読み取る', video: [
      ['設計の資料があれば、AIに読み取らせることもできます。', async (s) => { await s.press('Escape'); await s.settle(100) }],
      ['右上のボタンを押して、データの設計を書いた文章を貼り付けます。', async (s) => { await s.click(tool('スキーマから取り込み'), { ms: 800 }); await s.settle(200); await s.look(dialog, 1.2); await s.ring(c('[role="dialog"] textarea')) }],
      ['「AIで解析」を押すと、表と項目が作られます。AIが読み違えることもあります。', async (s) => { await s.ring(dialogButton('AIで解析')) }],
      ['作られた表は1つずつ開いて、元の資料と見比べてから使ってください。', async (s) => { await s.look(null); await s.click(dialogButton('キャンセル'), { ms: 500 }); await s.settle(100); await s.scroll(c('main h1'), 420, 600); await s.trace([card('在庫'), card('商品')], { ms: 700, stay: 400 }) }],
      ['今のデータベースに、直接つなぐ方法もあります。', async (s) => { await s.scroll(c('main h1'), -900, 500); await s.ring(t('DB接続を追加', { tag: 'main button' })) }],
      ['つなぐための情報は、取り扱いに注意が要ります。システムの担当者に相談してください。', async (s) => { await s.look(t('DB直結（複数）'), 1.6, { at: [0.5, 0.5] }) }],
    ] },
    { title: 'ほかの画面とつなぐ', video: [
      ['最後に、ほかの画面とのつながりと、コツです。', async (s) => { await s.look(null) }],
      ['「オブジェクト紐付け」で対象を選ぶと、ER図で、その囲みの中に入ります。', async (s) => { await s.scroll(c('main h1'), 420, 600); await s.look(c('main .grid > a', { nth: 0 }), 1.6, { at: [0.8, 0.8] }); await s.ring(t('オブジェクト紐付け', { tag: 'main label', nth: 0 })) }],
      ['その上の欄では、どの帳票や情報を、この表にしまうのかを選びます。', async (s) => { await s.ring(t('INPUT/OUTPUT 紐付け', { tag: 'main label', nth: 0 })) }],
      ['ここで選ぶ対象は、DFDやオブジェクト関係性マップと、同じものです。', async (s) => { await s.trace([t('在庫', { exact: true, tag: 'main .grid button span' })], { ms: 900 }) }],
      ['コツは、全部を一度に埋めようとしないことです。', async (s) => { await s.look(null) }],
      ['まず、発注や在庫のような中心の表から。意味で迷いそうな項目を、先に書きましょう。', async (s) => { await s.trace([card('在庫'), card('発注明細')], { ms: 900, stay: 800 }) }],
      ['データカタログの説明は、以上です。迷いやすい項目を1つ選び、説明を書いてみてください。', null],
    ] },
  ],
}
