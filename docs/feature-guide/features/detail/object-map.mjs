import { button, c, dialog, dialogButton, l, pause, points, t } from '../dsl.mjs'

/** カードは、作った順に並んでいる。 */
const names = ['仕入先', '商品', '発注', '発注明細', '在庫', '入荷', '納品書', '需要予測', '請求書']
const card = (name) => c('main foreignObject > div.rounded-xl', { nth: names.indexOf(name) })
/** 線に付いている言葉。押せる線は、言葉のすぐ下を通っている。 */
const line = (text) => t(text, { exact: true, tag: 'main svg text' })
const tool = (text) => t(text, { exact: true, tag: 'main button' })
const legend = c('main .absolute.bottom-3.left-3')
/** 右側に開く、カードの設定。 */
const panel = c('main .w-80')
/** 線を押すと開く設定。 */
const popup = c('main .absolute.z-10.w-64')

/** 最後に引いた線の上へ、カーソルを動かす。ratio は線のどこかを 0〜1 で表す。 */
async function onLine(s, ratio) {
  // 保存が済むと、9本めの線として現れる
  await s.frame.waitForFunction(() => document.querySelectorAll('main svg path[stroke="transparent"]').length === 9, { timeout: 15_000 })
  const at = await s.frame.evaluate((part) => {
    const path = [...document.querySelectorAll('main svg path[stroke="transparent"]')].at(-1)
    const point = path.getPointAtLength(path.getTotalLength() * part).matrixTransform(path.getScreenCTM())
    return { x: point.x, y: point.y }
  }, ratio)
  await s.moveTo(at.x * s.view.scale + s.view.x, at.y * s.view.scale + s.view.y, 900)
}

const uses = points('オブジェクト関係性マップを使う場面', ['新しいシステムで、何を管理するのかを決める', '部署ごとの考えの違いをそろえる', 'データの入れ物を設計する前に、全体の形を決める'])
const tips = points('うまく描くコツ', ['管理する対象の名前を付ける', '中心になる対象から広げる'])

/** 拡大中に画面の外の要素を探しても、字幕ごと横にずれないようにする。 */
const steady = (s) => s.page.addStyleTag({ content: 'html{overflow:hidden}body{position:fixed;overflow:clip}' })
/** 見出しまで、なめらかに送る。図の上でホイールを使うと、図のほうが動いてしまうため。 */
async function slide(s, target, block = 'start') {
  await (await s.find(target)).evaluate((node, value) => node.scrollIntoView({ behavior: 'smooth', block: value }), block)
  await new Promise((done) => setTimeout(done, 900))
}

export default {
  purpose: '「仕入先」「発注」などの管理する対象と、その関係を図にします。読み方から、線の引き方、データの表とのつなぎ方まで説明します。',
  chapters: [
    { title: 'オブジェクト関係性マップでできること', video: [
      ['オブジェクト関係性マップの使い方を、くわしく説明します。', async (s, ctx) => { await steady(s); await s.open(`${ctx.base}/object-map`) }],
      ['オブジェクトは、仕入先や商品、発注のような、仕事で管理する対象のことです。', async (s) => { await s.trace([card('仕入先'), card('商品'), card('発注')], { ms: 700, stay: 600 }) }],
      ['この画面では、対象をカードで並べ、どう関係するかを線で結びます。', async (s) => { await s.look(card('商品'), 1.5, { at: [0.5, 1.6] }); await s.trace([card('発注'), line('明細を持つ'), card('発注明細')], { ms: 800, stay: 500 }) }],
      ['使う場面は、大きく3つあります。', async (s) => { await uses(0)(s); await s.look(null) }],
      ['1つめは、新しいシステムで、何を管理するのかを決めるときです。', uses(1)],
      ['2つめは、部署ごとの考えの違いを、そろえるときです。', uses(2)],
      ['3つめは、データの入れ物を設計する前に、全体の形を決めるときです。', uses(3)],
    ] },
    { title: '図の読み方', video: [
      ['では、カードと線の読み方です。', null],
      ['カードの上が名前、その下が説明です。', async (s) => { await s.look(card('発注明細'), 2.1); await s.ring(card('発注明細')) }],
      ['「テーブル」の数字は、つながっているデータの表の数です。', async (s) => { await s.trace([t('テーブル 1', { tag: 'main foreignObject span', nth: 3 })], { ms: 900 }) }],
      ['線は、カードどうしの関係です。線の言葉で、どんな関係かが分かります。', async (s) => { await s.look(card('発注'), 1.9, { at: [1.2, 0.3] }); await s.ring(line('明細を持つ')) }],
      ['両端の印は、相手がいくつあるかを表します。Nは、いくつもある、という意味です。', async (s) => { await s.ring(null); await s.trace([line('明細を持つ')], { ms: 600, stay: 900 }); await s.trace([card('発注'), card('発注明細')], { ms: 700, stay: 700 }) }],
      ['発注と発注明細は「1対多」です。1回の発注に、いくつもの商品が並びます。', async (s) => { await s.ring(line('明細を持つ')) }],
      ['商品と在庫は「1対1」です。商品1つにつき、在庫の記録も1つです。', async (s) => { await s.look(card('商品'), 1.9, { at: [1.2, 0.7] }); await s.ring(line('在庫を持つ')) }],
      ['線の色でも見分けられます。左下に、色の説明があります。', async (s) => { await s.look(legend, 2, { at: [0.6, 0] }); await s.ring(legend) }],
    ] },
    { title: '対象を足す', video: [
      ['ここからは、例として「請求書」を足してみます。', async (s, ctx) => { await s.open(ctx.base) }],
      ['左のメニューから「オブジェクト関係性マップ」を開きます。', async (s) => { await s.menu('オブジェクト関係性マップ'); await s.find(card('発注'), { timeout: 15000 }) }],
      ['DFDを先に描いてあれば、そこに出てくる保管先を、まとめて取り込めます。', async (s) => { await s.ring(tool('DFDのデータストアから取り込み')) }],
      ['1つずつ足すときは、「オブジェクト追加」を押します。', async (s) => { await s.ring(tool('オブジェクト追加')); await pause(1200)(s); await s.click(tool('オブジェクト追加'), { ms: 700 }); await s.settle(200) }],
      ['右側に設定が開くので、名前を「請求書」にします。', async (s) => { await s.look(panel, 1.6, { at: [0.5, 0.25] }); await s.fill(c('main .w-80 input'), '請求書', 150); await s.press('Enter') }],
      ['説明も書いておきます。人によって、思い浮かべるものが違うためです。', async (s) => { await s.fill(l('このオブジェクトが表す'), '仕入先から月末に届く。その月の発注をまとめたもの', 60) }],
      ['新しいカードは、下に出ます。「全体表示」を押すと、全部が映ります。', async (s) => { await s.look(null); await pause(700)(s); await s.click(l('全体表示'), { ms: 800 }); await s.settle(100); await s.ring(card('請求書')) }],
      ['つかんで、青い点線の囲みの中へ動かします。囲みは、業務の領域を表します。', async (s) => { await s.drag(card('請求書'), card('需要予測'), { toAt: [0.5, 2.02], ms: 1700 }); await s.settle(200) }],
      ['中に入れると、左の一覧でも「発注」の領域に並びます。', async (s) => { await s.look(c('main .w-56'), 1.7, { at: [0.5, 0.35] }); await s.ring(t('請求書', { exact: true, tag: 'main .w-56 button' })) }],
    ] },
    { title: '関係を線で結ぶ', video: [
      ['次は、請求書と発注を、線で結びます。', async (s) => { await s.click(c('main .w-80 button', { nth: 1 })); await s.settle(200); await s.click(l('全体表示')) }],
      ['カードにマウスを乗せると、端に丸が出ます。そこから、発注のカードまで引きます。', async (s) => { await s.look(card('発注'), 1.5, { at: [0.3, 0.5] }); await s.point(card('請求書'), { ms: 700 }); await pause(800)(s); await s.drag(card('請求書'), card('発注'), { fromAt: [1, 0.5], toAt: [0.5, 1], ms: 1500 }); await s.settle(200) }],
      ['引いた線を押すと、設定が開きます。', async (s) => { await onLine(s, 0.25); await s.clickHere(); await s.settle(100) }],
      ['「カーディナリティ」は、相手がいくつあるか、という意味です。', async (s) => { await s.look(popup, 1.8, { at: [0.5, 0.4] }); await s.ring(c('main .absolute.z-10.w-64 select', { nth: 0 })) }],
      ['1枚の請求書に、その月の発注がいくつも載るので、「1対多」のままにします。', async (s) => { await pause(500)(s); await s.point(c('main .absolute.z-10.w-64 select', { nth: 0 }), { ms: 900 }) }],
      ['引き間違えたときは、同じ所にある「関係線を削除」で消せます。', async (s) => { await s.ring(t('関係線を削除', { tag: 'main button' })) }],
      ['「ラベル」には、「まとめて請求」のように、関係を短い言葉で書きます。', async (s) => { await s.ring(null); await s.fill(l('例: 1つの注文は'), 'まとめて請求', 110); await s.press('Enter') }],
      ['迷ったら、両側から数えます。1つの発注が、2枚の請求書に分かれることはないか。', async (s) => { await s.press('Escape'); await s.look(card('発注'), 1.7, { at: [0.2, 0.9] }); await s.trace([card('請求書'), card('発注'), card('請求書')], { ms: 800, stay: 600 }) }],
      ['もしあるなら、両側ともいくつもある、「多対多」になります。', async (s) => { await s.ring(line('まとめて請求')) }],
    ] },
    { title: '領域と一覧', video: [
      ['カードが増えてきたら、領域と一覧を使うと、整理しやすくなります。', async (s, ctx) => { await s.open(`${ctx.base}/object-map`) }],
      ['「スコープ」を押すと、新しい囲みを足せます。', async (s) => { await s.ring(tool('スコープ')) }],
      ['今ある囲みを押すと、右上で、どの領域のものか、色や枠線を変えられます。', async (s) => { await s.ring(null); await s.click(card('発注'), { dx: -0.12, dy: 1.45, ms: 800 }); await s.settle(100); await s.look(c('main .absolute.right-3.w-72'), 1.7) }],
      ['囲みが邪魔なときは、「囲み表示」を押すと隠せます。もう一度押すと、元に戻ります。', async (s) => { await s.press('Escape'); await s.look(null); await s.click(tool('囲み表示'), { ms: 800 }); await pause(2200)(s); await s.clickHere() }],
      ['画面の下には、同じ内容が、表の形で並んでいます。', async (s) => { await slide(s, t('オブジェクト一覧', { tag: 'main h2' })); await s.ring(t('オブジェクト一覧', { tag: 'main h2' })) }],
      ['名前や説明をまとめて直すなら、こちらのほうが早く済みます。', async (s) => { await s.trace([c('main tbody tr', { nth: 0 }), c('main tbody tr', { nth: 3 })], { ms: 800, stay: 500 }) }],
      ['カードを消すと、そこにつながる線も消えます。消す前に、よく確かめてください。', async (s) => { await s.look(l('オブジェクトを削除', { nth: 0 }), 1.7); await s.point(l('オブジェクトを削除', { nth: 0 }), { ms: 800 }) }],
    ] },
    { title: 'データの表とつなぐ', video: [
      ['カードは、実際のデータの表とつなげられます。', async (s) => { await s.look(null); await slide(s, c('main h1'), 'end'); await s.click(t('発注明細', { exact: true, tag: 'main .w-56 button' })); await s.settle(200) }],
      ['「所属テーブル」に、つながっている表が並びます。', async (s) => { await s.look(panel, 1.6, { at: [0.5, 0.75] }); await s.ring(t('所属テーブル', { tag: 'main label' })) }],
      ['足すときは、すぐ下の欄から選びます。1つの対象に、表がいくつあっても構いません。', async (s) => { await s.ring(c('main .w-80 select')) }],
      ['表の細かい中身は、「ER図でテーブル構造を見る」から確かめられます。', async (s) => { await s.look(null); await s.ring(t('ER図でテーブル構造を見る', { tag: 'main a' })) }],
      ['この画面で大きな形を決めて、細かい項目は、ER図とデータカタログで詰めていきます。', async (s) => { await s.ring(null); await s.trace([t('ER図', { exact: true, tag: 'aside a, nav a' }), t('データカタログ', { exact: true, tag: 'aside a, nav a' })], { ms: 900, stay: 700 }) }],
    ] },
    { title: 'AIの下書きと、コツ', video: [
      ['最後に、AIで下書きを作る方法と、コツを紹介します。', async (s, ctx) => { await s.open(`${ctx.base}/object-map`) }],
      ['「AIで生成」を押して、「自然言語」を選びます。', async (s) => { await s.click(tool('AIで生成'), { ms: 800 }); await s.settle(100); await pause(500)(s); await s.click(dialogButton('自然言語'), { ms: 600 }) }],
      ['仕事で扱うもののつながりを、普段の言葉で書きます。', async (s) => { await s.look(dialog, 1.35); await s.fill(c('[role="dialog"] textarea'), '入荷した品物に不良があると、返品が作られる。返品は仕入先に送る。', 60) }],
      ['「生成」を押すと、今の図に、カードと線が足されます。', async (s) => { await s.ring(dialogButton('生成')) }],
      ['似た名前のカードが重なっていないか、1つずつ確かめてください。', async (s) => { await s.look(null); await s.press('Escape'); await s.settle(100); await s.trace([card('入荷'), card('納品書')], { ms: 800, stay: 500 }) }],
      ['できた図は、「共有」から、見るだけのリンクを発行できます。', async (s) => { await s.ring(button('共有')) }],
      ['「一般公開」は、ログインしない人も見られます。社内向けなら「組織メンバーのみ」を選びます。', async (s) => { await s.ring(null); await s.click(button('共有'), { ms: 700 }); await s.settle(200); await s.look(dialog, 1.4); await s.ring(t('組織メンバーのみ', { tag: '[role="dialog"] button' })) }],
      ['コツの1つめは、画面の名前を付けないこと。「発注入力」より「発注」が向いています。', async (s) => { await tips(0)(s); await s.press('Escape'); await s.look(null); await tips(1)(s) }],
      ['2つめは、発注のような中心から始めて、周りへ広げていくことです。', tips(2)],
      ['オブジェクト関係性マップの説明は、以上です。大事な対象を、5つ書き出してみてください。', async (s) => { await s.hideBoard(); await s.look(null) }],
    ] },
  ],
}
