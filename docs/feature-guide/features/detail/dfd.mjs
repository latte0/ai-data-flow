import { button, c, dialog, dialogButton, go, l, pause, points, t } from '../dsl.mjs'

const node = (text) => t(text, { tag: '.react-flow__node' })
/** 名前がぴったり同じ図形（「発注」と「発注量を算定し発注する」を分ける）。 */
const only = (text) => t(text, { exact: true, tag: '.react-flow__node' })
/** 矢印に付いているラベル（白）と、情報種別（緑）。 */
const label = (text) => t(text, { exact: true, tag: '.react-flow__edgelabel-renderer .bg-white span' })
const kind = (text) => t(text, { tag: '.react-flow__edgelabel-renderer .bg-emerald-50' })
/** 図形や矢印を押すと左上に開く設定。 */
const panel = c('main .absolute.left-3.top-3')
const canvas = c('main .react-flow')
const legend = c('main .react-flow__panel.bottom.left', { nth: -1 })
const order = node('発注量を算定')
const receive = node('入荷を検収')
const pay = node('請求書の支払い')
const tool = (text) => t(text, { exact: true, tag: 'main .react-flow__panel button' })

const uses = points('DFDを使う場面', ['新しいシステムに必要なデータを洗い出す', '同じデータを何度も入力している所を見つける', '取引先やほかの部署と、受け渡すものを決める'])
const tips = points('うまく描くコツ', ['処理には、入る矢印と出る矢印の両方を付ける', '処理と処理の間には、保管先を置く', '細かい手順は、業務フローに書く'])

/** 図形を、図の中の座標 [x, y] へ動かす。 */
async function place(s, target, [x, y], ms = 900, fromAt = [0.5, 0.8]) {
  const element = await s.find(target)
  const now = await element.evaluate((item) => { const { e, f } = new DOMMatrix(getComputedStyle(item).transform); return { x: e, y: f } })
  const zoom = await s.frame.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('.react-flow__viewport')).transform).a) * s.view.scale
  await s.drag(target, { by: [(x - now.x) * zoom, (y - now.y) * zoom] }, { ms, fromAt })
}

/** 2回続けて押す。 */
async function twice(s, target, ms = 600) {
  await s.point(target, { ms })
  await s.page.evaluate((x, y) => window.studio.ripple(x, y), s.position.x, s.position.y)
  await s.page.mouse.click(s.position.x, s.position.y, { count: 2, delay: 40 })
  await pause(250)(s)
}

/** 引いたばかりの矢印のラベルを2回押して、名前を書く。 */
async function rename(s, text, delay = 60) {
  await twice(s, label('情報'), 450)
  await s.frame.evaluate(() => document.activeElement?.select?.())
  await s.type(text, delay)
  await s.press('Enter')
}

/** 図の何も無い所を押して、設定を閉じる。 */
const closePanel = async (s) => { await s.click(canvas, { dx: 0.22, dy: 0.93, ms: 300, after: 150 }) }
/** 図を画面の幅いっぱいに写す。 */
const wide = (s) => s.look(canvas, 1.25)
/** 拡大中に画面の外の要素を探しても、字幕ごと横にずれないようにする。 */
const steady = (s) => s.page.addStyleTag({ content: 'html{overflow:hidden}body{position:fixed;overflow:clip}' })

/** 見本の図の並び。線が重ならず、発注の流れを左上から順に追えるようにする。 */
const at = {
  営業部: [-180, 40], 仕入先: [-180, 340],
  発注量を算定し発注する: [400, 40], 入荷を検収する: [400, 340],
  発注: [240, 190], 在庫: [560, 190],
}
const sides = {
  受注見込みリスト: ['right', 'left'], 在庫数: ['top', 'right'], 発注書: ['left', 'top'], 発注実績: ['bottom', 'top'],
  納品書: ['right', 'left'], 発注内容: ['bottom', 'top'], '入荷数（在庫更新）': ['right', 'bottom'],
}

export default {
  purpose: '業務を、データの流れで表した図です。図の読み方から、作り方、一覧表での確かめ方まで説明します。',
  // 図の並びを整え、「再生成」で増える業務フロー（請求書の支払い）を1枚足す
  prepare: async (ctx) => {
    const { id } = await ctx.post('/business-flows', { projectId: ctx.id, name: '請求書の支払い（現状）', kind: 'ASIS', description: '請求書が届いてから、銀行に振込データを送るまで' })
    await ctx.post(`/business-flows/${id}/graph`, {
      nodes: [
        { key: 'start', label: '請求書が届く', type: 'START', roleName: '購買部' },
        { key: 'check', label: '発注の内容と照らし合わせる', type: 'MANUAL_OPERATION', roleName: '購買部', processingTime: '約15分' },
        { key: 'record', label: '支払いを登録する', type: 'SYSTEM_INTEGRATION', roleName: '基幹システム' },
        { key: 'end', label: '振込データを送る', type: 'END', roleName: '購買部' },
      ],
      edges: [{ from: 'start', to: 'check' }, { from: 'check', to: 'record' }, { from: 'record', to: 'end' }],
    })
    const path = `/projects/${ctx.id}/dfd`
    const graph = await ctx.get(`${path}/json`)
    for (const item of graph.nodes) {
      const name = item.dataObjectName ?? item.label
      ;[item.positionX, item.positionY] = at[name]
      if (name.startsWith('発注量')) item.refFlowId = ctx.asis
    }
    for (const flow of graph.flows) [flow.sourceHandle, flow.targetHandle] = sides[flow.label]
    await ctx.put(`${path}/json`, graph)
    const { id: diagram } = await ctx.get(path)
    for (const note of await ctx.get(`/dfd-diagrams/${diagram}/annotations`)) {
      await ctx.patch(`/dfd-annotations/${note.id}`, { positionX: 740, positionY: 300, text: '在庫への書き戻しは手作業。あるべき姿では自動にする' })
    }
  },
  chapters: [
    { title: 'DFDでできること', video: [
      ['DFDの使い方を、くわしく説明します。', async (s, ctx) => { await steady(s); await s.open(`${ctx.base}/dfd`) }],
      ['DFDは、データの流れを描いた図です。', async (s) => { await s.trace([node('営業部'), order], { ms: 900 }) }],
      ['データがどこから来て、どこに残り、どこへ渡るのかが分かります。', async (s) => { await s.trace([label('受注見込みリスト'), only('発注'), only('仕入先')], { ms: 850, stay: 600 }) }],
      ['業務フローが作業の順番を見る図なら、DFDは、データの行き先を見る図です。', async (s) => { await s.look(canvas, 1.2); await s.trace([order, label('発注書'), only('仕入先')], { ms: 900, stay: 600 }) }],
      ['これは、食品会社の発注業務を描いた見本です。', async (s) => { await s.look(null); await s.ring(t('発注業務 DFD', { tag: 'main h2' })) }],
      ['使う場面は、大きく3つあります。', uses(0)],
      ['1つめは、新しいシステムに、どんなデータが必要かを洗い出すときです。', uses(1)],
      ['2つめは、同じデータを何度も入力している所を、見つけるときです。', uses(2)],
      ['3つめは、取引先やほかの部署と、何を受け渡すかを決めるときです。', uses(3)],
    ] },
    { title: '図の読み方', video: [
      ['まず、図の読み方です。', null],
      ['出てくる形は、3種類だけです。左下に、見分けるための説明があります。', async (s) => { await s.look(legend, 2); await s.ring(legend) }],
      ['丸は処理です。データを受け取って、何かをする仕事を表します。', async (s) => { await s.look(order, 1.9, { at: [0.5, 1.5] }); await s.ring(order) }],
      ['灰色の四角は、外部実体です。データをくれる相手や、渡す相手のことです。', async (s) => { await s.look(node('営業部'), 1.7, { at: [1, 2] }); await s.ring(only('仕入先')) }],
      ['外部といっても、社外とは限りません。ここでは、社内の営業部も入っています。', async (s) => { await pause(2200)(s); await s.ring(node('営業部')) }],
      ['緑色の形は、データの保管先です。画面では「オブジェクト」と呼びます。', async (s) => { await s.look(only('在庫'), 1.9, { at: [0, 0.5] }); await s.ring(only('発注')) }],
      ['台帳や、システムの中の保存場所だと考えてください。', async (s) => { await s.ring(null); await s.trace([only('発注'), only('在庫')], { ms: 800, stay: 700 }) }],
      ['矢印は、データの流れです。白いラベルに、何が流れるかを書きます。', async (s) => { await s.look(label('受注見込みリスト'), 2.1); await s.ring(label('受注見込みリスト')) }],
      ['その上の緑のラベルは、情報種別です。帳票なのか、情報なのかを示します。', async (s) => { await s.ring(kind('受注見込みリスト')) }],
      ['青い点線は、自分たちの仕組みの範囲です。やりとりする相手は、外側に置きます。', async (s) => { await s.look(null); await s.ring(c('.react-flow__node-boundary')) }],
    ] },
    { title: '流れを追ってみる', video: [
      ['では、発注の流れを、順番に追ってみましょう。', async (s) => { await s.moveTo(560, 640, 300) }],
      ['始まりは営業部です。「受注見込みリスト」を、発注の処理に渡します。', async (s) => { await s.look(label('受注見込みリスト'), 1.6, { at: [0.7, 3] }); await s.trace([node('営業部'), label('受注見込みリスト'), order], { ms: 900, stay: 500 }) }],
      ['発注の処理は、在庫から「在庫数」も受け取って、発注する量を決めます。', async (s) => { await s.look(only('在庫'), 1.7, { at: [0, 0] }); await s.trace([only('在庫'), label('在庫数'), order], { ms: 900, stay: 600 }) }],
      ['決まったら、「発注書」を仕入先に送ります。', async (s) => { await s.look(null); await s.trace([order, label('発注書'), only('仕入先')], { ms: 800, stay: 250 }) }],
      ['同時に、いつ何を頼んだかを、「発注」に残します。', async (s) => { await s.look(only('発注'), 1.7, { at: [1, 0.3] }); await s.trace([label('発注実績'), only('発注')], { ms: 700, stay: 400 }) }],
      ['品物が届いたら、仕入先の納品書と、残しておいた発注内容を見比べます。', async (s) => { await s.look(receive, 1.6, { at: [0, 0.2] }); await s.trace([label('納品書'), label('発注内容'), receive], { ms: 800, stay: 700 }) }],
      ['最後に、届いた数を在庫に書き戻します。', async (s) => { await s.look(only('在庫'), 1.7, { at: [0.8, 1] }); await s.trace([label('入荷数（在庫更新）'), only('在庫')], { ms: 700, stay: 400 }) }],
      ['付箋には、この書き戻しが手作業だと書いてあります。改善したい所です。', async (s) => { await s.ring(c('.react-flow__node-annotation')) }],
      ['このように、データを追っていくと、手作業や抜けに気づきやすくなります。', async (s) => { await s.look(null); await s.trace([node('営業部'), order, only('発注'), receive, only('在庫')], { ms: 600, stay: 250 }) }],
    ] },
    { title: '業務フローから処理を作る', video: [
      ['ここからは、図に描き足していきます。', async (s, ctx) => { await s.open(ctx.base) }],
      ['左のメニューから「DFD」を開きます。', async (s) => { await s.menu('DFD'); await s.find(order, { timeout: 15000 }) }],
      ['処理の丸は、業務フローから作れます。いちから描く必要はありません。', async (s) => { await s.trace([order, receive], { ms: 1000, stay: 700 }) }],
      ['例として、「請求書の支払い」という業務フローを、先に描いておきました。', async (s) => { await s.ring(t('業務フロー', { exact: true, tag: 'aside a, aside button, nav a, nav button' })) }],
      ['右上の「再生成」を押すと、業務フロー1枚につき、丸が1つできます。', async (s) => { await s.ring(tool('再生成')); await pause(2500)(s); await s.click(tool('再生成'), { ms: 700 }); await s.settle(400) }],
      ['図がまだ無いときは、代わりに「DFDを生成」というボタンが出ます。', async (s) => { await s.ring(tool('再生成')) }],
      ['できた丸は、図の下に並びます。マウスのホイールで、図を動かしてみましょう。', async (s) => { await wide(s); await s.scroll(canvas, 260, 1600) }],
      ['「あるべき」の業務フローや、細かい図も丸になりました。今回は使わないので、消します。', async (s) => { for (const name of ['あるべき', '確認・承認']) { await s.click(node(name), { ms: 600, after: 200 }); await pause(500)(s); await s.click(t('削除', { exact: true, tag: 'main .absolute.left-3.top-3 button' }), { ms: 500 }) } await s.click(c('main .absolute.right-3.top-3 button', { nth: 0 }), { ms: 400 }); await s.point(pay, { ms: 500 }) }],
      ['ただし、次に「再生成」を押すと、また出てきます。押した後に確かめてください。', async (s) => { await s.ring(tool('再生成')) }],
      ['手で足した図形や、動かした位置は、「再生成」をしても、そのまま残ります。', async (s) => { await s.trace([only('仕入先'), receive], { ms: 900, stay: 700 }) }],
      ['丸を2回続けて押すと、同じ画面で、その業務フローだけのDFDが開きます。', async (s) => { await pause(1200)(s); await twice(s, pay, 900); await s.look(null); await s.find(t('業務フローを開く', { tag: 'main a' }), { timeout: 15000 }) }],
      ['初めは空です。「DFDを生成」を押すと、フローの中の作業が、1つずつ丸になります。', async (s) => { await s.ring(button('DFDを生成')); await pause(1500)(s); await s.ring(null); await s.click(button('DFDを生成'), { ms: 700 }); await s.find(node('照らし合わせる'), { timeout: 15000 }); await s.settle(400) }],
      ['細かく見たい業務だけ、この図に分けて描けば、全体の図は込み合いません。', async (s) => { await s.trace([node('照らし合わせる'), node('支払いを登録する')], { ms: 900, stay: 700 }) }],
      ['上の「プロジェクト全体のDFD」で、元の図に戻ります。手順は「業務フローを開く」で見られます。', async (s) => { await s.ring(t('プロジェクト全体のDFD', { tag: 'main a' })); await pause(3000)(s); await s.ring(t('業務フローを開く', { tag: 'main a' })) }],
    ] },
    { title: '相手と保管先を足す', video: [
      ['次は、支払いに関わる相手と、保管先を足します。', async (s, ctx) => { await s.open(`${ctx.base}/dfd`); await wide(s) }],
      ['先に、支払いの丸を、空いている場所へ動かします。位置は自動で残ります。', async (s) => { await place(s, pay, [1040, 440], 1600); await s.settle(200) }],
      ['支払いのデータを渡す相手は、銀行です。「外部実体」を押します。', async (s) => { await s.ring(tool('外部実体')); await pause(1700)(s); await s.click(tool('外部実体'), { ms: 700 }); await s.settle(300) }],
      ['新しい四角が出ました。押すと、左上で名前を変えられます。', async (s) => { await s.click(only('外部実体'), { ms: 700 }); await s.settle(200); await s.ring(c('main .absolute.left-3.top-3 input')) }],
      ['名前を「銀行」に変えて、支払いの右側の空いた所へ動かします。', async (s) => { await s.fill(c('main .absolute.left-3.top-3 input'), '銀行', 90); await closePanel(s); await s.settle(100); await place(s, only('銀行'), [1370, 240], 900) }],
      ['保管先は「オブジェクト」から足します。今ある保管先の一覧からも選べます。', async (s) => { await s.click(tool('オブジェクト'), { ms: 800 }); await s.look(l('例: 受注台帳'), 1.8, { at: [0.5, -0.5] }); await s.ring(t('オブジェクトを選ぶ', { tag: 'main button' })) }],
      ['「在庫」のように、もうある物を、別の名前で作り直さないためです。', async (s) => { await pause(600)(s); await s.trace([t('既存のオブジェクトから選択'), t('オブジェクトを選ぶ', { tag: 'main button' })], { ms: 700 }) }],
      ['今回は新しく、「支払台帳」と書いて、「追加」を押します。', async (s) => { await s.ring(null); await s.fill(l('例: 受注台帳'), '支払台帳', 130); await pause(400)(s); await s.click(t('追加', { exact: true, tag: 'main .react-flow__panel button' }), { ms: 500 }); await wide(s); await s.settle(200) }],
      ['これも動かして、支払いの上に置きます。', async (s) => { await place(s, only('支払台帳'), [1040, 240], 1100); await s.settle(100) }],
      ['ここで付けた名前は、オブジェクト関係性マップやER図でも、同じものが使われます。', async (s) => { await s.look(only('支払台帳'), 1.9); await s.ring(only('支払台帳')) }],
      ['名前を変えると、ほかの図の名前も変わります。直すときは、周りの人に知らせましょう。', async (s) => { await s.trace([only('支払台帳')], { ms: 900 }) }],
    ] },
    { title: '矢印でつなぐ', video: [
      ['図形がそろったら、矢印でつなぎます。', async (s, ctx) => { await s.open(`${ctx.base}/dfd`); await wide(s) }],
      ['仕入先の端にある小さな丸から、支払いの丸の端まで、線を引きます。', async (s) => { await s.connect(only('仕入先'), 'bottom', pay, 'left', { ms: 2000 }); await s.settle(100) }],
      ['引き始めた図形から、離した図形へ矢印が向きます。データが動く向きに引いてください。', async (s) => { await s.trace([only('仕入先'), pay], { ms: 1500, stay: 700 }) }],
      ['最初は「情報」という名前です。ラベルを2回続けて押して、「請求書」に直します。', async (s) => { await s.ring(label('情報')); await pause(2200)(s); await s.ring(null); await rename(s, '請求書', 130) }],
      ['左上には、選んだ矢印の設定が開いています。', async (s) => { await s.look(panel, 1.8); await s.ring(panel) }],
      ['「情報種別」では、何で受け渡すのかを選びます。無ければ、右の「＋」で足せます。', async (s) => { await s.ring(c('main .absolute.left-3.top-3 [role="combobox"]')); await pause(2600)(s); await s.ring(null); await s.click(l('新規 INPUT/OUTPUT を追加'), { ms: 700 }); await s.settle(200) }],
      ['名称は「請求書」、区分は「帳票」です。帳票は、紙やファイルの書類のことです。', async (s) => { await s.look(dialog, 1.5); await s.fill(l('例: 受注データ'), '請求書', 70); await s.click(c('[role="dialog"] [role="combobox"]'), { ms: 500 }); await pause(500)(s); await s.click(t('帳票', { exact: true, tag: '[role="option"]' }), { ms: 500 }) }],
      ['「追加して選択」を押すと、矢印に緑のラベルが付きます。', async (s) => { await s.click(dialogButton('追加して選択'), { ms: 700 }); await s.settle(200); await s.look(label('請求書'), 1.8, { at: [0.5, -2] }); await s.ring(kind('請求書')) }],
      ['同じやり方で、支払台帳へは「支払実績」をつなぎます。', async (s) => { await wide(s); await closePanel(s); await s.connect(pay, 'top', only('支払台帳'), 'bottom', { ms: 450 }); await rename(s, '支払実績', 30) }],
      ['銀行へは、「振込データ」です。お金を振り込むための情報を渡します。', async (s) => { await s.connect(pay, 'right', only('銀行'), 'bottom', { ms: 450 }); await rename(s, '振込データ', 30) }],
      ['これで、請求書が届いてから、銀行に渡すまでがつながりました。', async (s) => { await s.trace([label('請求書'), pay, label('支払実績'), label('振込データ'), only('銀行')], { ms: 600, stay: 250 }) }],
    ] },
    { title: '直す・書き足す', video: [
      ['線が込み合ってきたら、見やすく直しましょう。', wide],
      ['「全画面」を押すと、画面いっぱいに広げて直せます。エスケープキーで、元に戻ります。', async (s) => { await s.look(null); await s.click(tool('全画面'), { ms: 700 }); await s.settle(600); await pause(2600)(s); await s.press('Escape'); await s.settle(500); await wide(s) }],
      ['ラベルが重なったときは、つかんで動かすと、矢印に沿って移ります。', async (s) => { await s.drag(label('請求書'), { by: [-190, 10] }, { ms: 1500 }); await s.settle(100) }],
      ['矢印を選ぶと、線の形も変えられます。「角ばり」と「曲線」と「直線」があります。', async (s) => { await s.click(label('発注書'), { ms: 600 }); await s.settle(100); await s.look(panel, 1.7); await s.trace([button('角ばり'), button('曲線'), button('直線')], { ms: 500, stay: 500 }) }],
      ['選んだ矢印の先には、青い丸が出ます。別の図形へ動かすと、つなぎ先が変わります。', async (s) => { await s.look(only('仕入先'), 1.8); await s.ring(l('ドラッグ: ノードへ=付け替え')) }],
      ['何もない所で離すと、矢印が消えます。うっかり離さないように、気をつけてください。', async (s) => { await s.point(l('ドラッグ: ノードへ=付け替え'), { ms: 900 }) }],
      ['気づいたことは、「付箋」で図の上に残します。', async (s) => { await wide(s); await closePanel(s); await s.click(tool('付箋'), { ms: 700 }); await s.settle(200) }],
      ['ここでは、「請求書の照合に1件15分」と書いておきます。', async (s) => { await s.fill(l('付箋に入力', { nth: -1 }), '請求書の照合に1件15分', 50); await closePanel(s); await s.settle(50); await place(s, c('.react-flow__node-annotation', { nth: -1 }), [760, 520], 900, [0.5, 0.06]) }],
      ['図全体を動かしたいときは、「選択」を押して「移動」に切り替え、つかんで動かします。', async (s) => { await s.click(tool('選択'), { ms: 700 }); await pause(700)(s); await s.drag(canvas, { by: [-140, 0] }, { fromAt: [0.5, 0.93], ms: 900 }); await s.click(tool('移動'), { ms: 600 }) }],
      ['図形を押すと、右側にファイルを付ける場所が出ます。', async (s) => { await s.click(only('仕入先'), { ms: 800 }); await s.settle(300); await s.ring(c('main .absolute.right-3.top-3')) }],
      ['実際の納品書の写真などを付けておくと、後から見た人にも伝わりやすくなります。', async (s) => { await s.look(c('main .absolute.right-3.top-3'), 1.7); await s.trace([t('既存ファイル・スクリーンショットから選択')], { ms: 900 }) }],
    ] },
    { title: '一覧表で確かめる', video: [
      ['描いた図は、表の形でも確かめられます。', go('/dfd')],
      ['左上の「一覧表」を押すと、矢印が1本ずつ、行になって並びます。', async (s) => { await s.ring(button('一覧表')); await pause(1200)(s); await s.click(button('一覧表'), { ms: 600 }); await s.settle(300) }],
      ['「源泉」はデータの出どころ、「宛先」は届け先のことです。', async (s) => { await s.look(c('main table'), 1.35, { at: [0.3, 0.3] }); await s.trace([t('源泉', { exact: true, tag: 'th' }), t('宛先', { exact: true, tag: 'th' })], { ms: 800, stay: 900 }) }],
      ['「方向」を見ると、処理に入るデータか、出ていくデータかが分かります。', async (s) => { await s.look(c('main table'), 1.35, { at: [0.7, 0.3] }); await s.ring(t('方向', { exact: true, tag: 'th' })) }],
      ['情報種別が空いている行は、何で受け渡すのかが、まだ決まっていない所です。', async (s) => { await s.ring(c('main tbody tr', { nth: 3 })) }],
      ['新しいシステムとのつなぎ込みを相談するとき、この表が確認の一覧になります。', async (s) => { await s.look(null); await s.trace([c('main tbody tr', { nth: 0 }), c('main tbody tr', { nth: 4 }), c('main tbody tr', { nth: -1 })], { ms: 700, stay: 500 }) }],
      ['画面の下にある「情報種別」は、受け渡すものの一覧です。', async (s) => { await s.scroll(c('main table'), 700, 900); await s.ring(t('情報種別', { exact: true, tag: 'main h3' })) }],
      ['行を開くと、発注書の見本のような、実際の書類のファイルを付けておけます。', async (s) => { await s.click(l('具体帳票を表示', { nth: 0 }), { ms: 700 }); await s.settle(200); await s.ring(t('具体帳票をドラッグ')) }],
    ] },
    { title: '共有する', video: [
      ['できた図は、関係者に見てもらいましょう。', go('/dfd')],
      ['「共有」を押すと、見るだけのリンクを発行できます。', async (s) => { await s.click(button('共有'), { ms: 800 }); await s.settle(200); await s.look(dialog, 1.5) }],
      ['「一般公開」は、リンクを知っていれば誰でも見られます。', async (s) => { await s.ring(t('一般公開', { tag: '[role="dialog"] button' })) }],
      ['社内の業務の図なら、「組織メンバーのみ」を選んでから発行してください。', async (s) => { await s.ring(null); await s.click(t('組織メンバーのみ', { tag: '[role="dialog"] button' }), { ms: 800 }); await s.ring(t('組織メンバーのみ', { tag: '[role="dialog"] button' })) }],
      ['資料に貼るなら、「PNG出力」で、図の全体を画像として保存します。', async (s) => { await s.press('Escape'); await s.look(null); await s.ring(tool('PNG出力')) }],
      ['「エクスポート」は、図の中身をファイルに書き出します。', async (s) => { await s.ring(t('エクスポート', { exact: true, tag: 'main button' })) }],
      ['「インポート」は、今の図を丸ごと置き換えます。先に書き出して、控えを残してください。', async (s) => { await s.ring(t('インポート', { exact: true, tag: 'main button' })) }],
    ] },
    { title: 'うまく描くコツ', video: [
      ['最後に、うまく描くコツを3つ紹介します。', null],
      ['1つめは、処理に、入る矢印と出る矢印の両方を付けることです。', async (s) => { await tips(0)(s); await tips(1)(s) }],
      ['どちらかが無い処理は、聞き取りが足りていないのかもしれません。', async (s) => { await s.hideBoard(); await s.look(pay, 1.5, { at: [0.5, 0] }); await s.trace([label('請求書'), pay, label('振込データ')], { ms: 700, stay: 400 }) }],
      ['2つめは、処理と処理の間に、保管先を置くことです。', async (s) => { await s.look(null); await tips(2)(s) }],
      ['丸どうしを直接つないだ矢印は、「再生成」を押したときに消えることがあります。', async (s) => { await s.hideBoard(); await s.trace([order, only('発注'), receive], { ms: 900, stay: 700 }) }],
      ['3つめは、細かい手順は業務フローに書くこと。この図は、全体を見渡すために使います。', tips(3)],
      ['保管先どうしの関係は、「オブジェクト関係性マップ」で、もっとくわしく整理できます。', async (s) => { await s.hideBoard(); await s.ring(t('オブジェクト関係性マップ', { tag: 'aside a, aside button, nav a, nav button' })) }],
      ['DFDの説明は、以上です。まずは、いちばん困っている業務から描いてみてください。', async (s) => { await s.ring(null) }],
    ] },
  ],
}
