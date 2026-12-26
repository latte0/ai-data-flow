import { c, dialog, dialogButton, l, pause, points, t } from '../dsl.mjs'

/** 図の中の箱。題字で探すので、線の動きは変わらない。 */
const table = (name) => t(name, { exact: true, tag: 'main svg g.cursor-move > text' })
/** 箱の全体。物理名の順に並んでいる。 */
const names = ['在庫', '商品', '発注明細', '発注', '入荷', '仕入先の担当者', '仕入先']
const box = (name) => c('main svg g.cursor-move', { nth: names.indexOf(name) })
const word = (text, nth = 0) => t(text, { exact: true, tag: 'main svg text', nth })
/** 箱の中の項目。同じ名前の項目が、ほかの表にもある。 */
const field = (text, nth = 0) => t(text, { exact: true, tag: 'main svg g.cursor-move text', nth })
const tool = (text) => t(text, { exact: true, tag: 'main button' })
/** 一覧で、担当者の表の行にある「所属オブジェクト」の欄。未分類は一番下に出る。 */
const owner = c('main .divide-y button[role="combobox"]', { nth: -1 })

const uses = points('ER図を使う場面', ['開発会社と、データのしまい方を確かめる', '今のシステムの、表のつながりを調べる', '同じ項目を、2か所に持っていないか見直す'])
const order = points('見る順番のコツ', ['テーブル名のみ：どんな表があるか', 'キーのみ：表どうしのつながり', '全カラム：項目の過不足'])

/** 拡大中に画面の外の要素を探しても、字幕ごと横にずれないようにする。 */
const steady = (s) => s.page.addStyleTag({ content: 'html{overflow:hidden}body{position:fixed;overflow:clip}' })

/** 見出しまで、なめらかに送る。図の上でホイールを使うと、図のほうが動いてしまうため。 */
async function slide(s, target, block = 'start') {
  await (await s.find(target)).evaluate((node, value) => node.scrollIntoView({ behavior: 'smooth', block: value }), block)
  await new Promise((done) => setTimeout(done, 900))
}

export default {
  purpose: 'データをしまう表と、表どうしのつながりを図で見ます。読み方から、並べ方、つながりの足し方まで説明します。',
  // 箱が重ならない並びに直し、つながりも所属もまだ無い「仕入先の担当者」の表を足しておく。
  prepare: async (ctx) => {
    const base = `/projects/${ctx.id}`
    const added = await ctx.post('/tables', { projectId: ctx.id, name: 'supplier_contacts', displayName: '仕入先の担当者', description: '仕入先ごとの、発注の連絡先', tags: ['発注'] })
    for (const [index, [name, displayName, dataType, more]] of [
      ['id', '担当者ID', 'UUID', { isPrimaryKey: true }], ['supplier_id', '仕入先ID', 'UUID', {}], ['name', '担当者名', 'STRING', {}], ['phone', '電話番号', 'STRING', {}],
    ].entries()) await ctx.post(`/tables/${added.id}/columns`, { name, displayName, dataType, order: index, isNullable: false, ...more })
    const graph = await ctx.get(`${base}/er-graph`)
    const at = { 仕入先の担当者: [-340, 120], 仕入先: [0, 120], 発注: [370, 40], 商品: [370, 290], 入荷: [740, -34], 発注明細: [740, 158], 在庫: [740, 371] }
    await ctx.put(`${base}/er-positions`, { positions: graph.tables.map((item) => ({ id: item.id, positionX: at[item.displayName][0], positionY: at[item.displayName][1] })) })
    const empty = { 納品書: [1060, -20], 需要予測: [20, 340] }
    await ctx.put(`${base}/data-objects/positions`, { positions: graph.objects.filter((item) => empty[item.name]).map((item) => ({ id: item.id, positionX: empty[item.name][0], positionY: empty[item.name][1] })) })
  },
  chapters: [
    { title: 'ER図でできること', video: [
      ['ER図の使い方を、くわしく説明します。', async (s, ctx) => { await steady(s); await s.open(`${ctx.base}/er-diagram`) }],
      ['ER図は、データをしまう表と、表どうしのつながりを描いた図です。', async (s) => { await s.trace([box('仕入先'), box('発注'), box('発注明細')], { ms: 800, stay: 500 }) }],
      ['オブジェクト関係性マップが大まかな関係を描くのに対し、こちらは、しまい方まで細かく描きます。', async (s) => { await s.ring(word('FK', 4)); await pause(1200)(s); await s.look(box('発注'), 1.8); await s.ring(box('発注')) }],
      ['表は、Excelのシートのようなものです。この画面では、「テーブル」と呼びます。', async (s) => { await s.look(box('仕入先'), 2); await s.ring(box('仕入先')) }],
      ['使う場面は、大きく3つあります。', async (s) => { await uses(0)(s); await s.look(null) }],
      ['1つめは、開発会社と、データのしまい方を確かめるときです。', uses(1)],
      ['2つめは、今のシステムの、表のつながりを調べるときです。', uses(2)],
      ['3つめは、同じ項目を、2か所に持っていないか、見直すときです。', uses(3)],
    ] },
    { title: '図の読み方', video: [
      ['まず、箱の中の読み方です。', null],
      ['上の太い文字が、表の名前。その下に並ぶのが、シートの見出しに当たる項目です。', async (s) => { await s.look(box('発注'), 2.2); await s.trace([table('発注'), word('ordered_at')], { ms: 800, stay: 700 }) }],
      ['項目のことを、この画面では「カラム」と呼びます。', async (s) => { await s.ring(word('ordered_at')) }],
      ['右端の薄い英語は、入る値の種類です。数なのか、文字なのか、日時なのかを表します。', async (s) => { await s.ring(word('DATETIME', 1)) }],
      ['黄色い印は、1件ずつを見分けるための番号です。社員番号のような役目をします。', async (s) => { await s.ring(word('PK', 2)) }],
      ['紫の印は、ほかの表の番号を書いておく項目です。', async (s) => { await s.ring(word('FK', 4)) }],
      ['発注の表には、仕入先の番号があります。だから、どこへの発注かが分かります。', async (s) => { await s.look(box('仕入先'), 1.8, { at: [1.3, 0.3] }); await s.trace([field('supplier_id', 1)], { ms: 900 }); await s.ring(field('supplier_id', 1)) }],
      ['番号だけを持つのは、仕入先の名前や連絡先を、1か所で直せるようにするためです。', async (s) => { await s.ring(box('仕入先')) }],
      ['このつながりが、灰色の線です。矢印の先が、番号の持ち主になります。', async (s) => { await s.trace([field('supplier_id', 1), word('supplier_id', 1), field('id', 5)], { ms: 1100, stay: 500 }) }],
      ['点線の囲みは、管理する対象です。オブジェクト関係性マップと、同じ物を指します。', async (s) => { await s.look(null); await s.trace([word('発注', 0), word('商品', 0)], { ms: 900, stay: 800 }) }],
    ] },
    { title: '見やすくする', video: [
      ['次は、図を見やすくする操作です。', async (s, ctx) => { await s.open(ctx.base) }],
      ['左のメニューから「ER図」を開きます。', async (s) => { await s.menu('ER図'); await s.find(box('仕入先'), { timeout: 15000 }) }],
      ['左上のボタンで、箱に出す中身を選べます。「キーのみ」を押してみます。', async (s) => { await s.click(tool('キーのみ'), { ms: 900 }); await s.settle(200) }],
      ['つながりに関わる項目だけが残り、線を追いやすくなりました。', async (s) => { await s.look(box('発注'), 1.7, { at: [0.8, 0.8] }); await s.trace([box('発注明細'), box('発注')], { ms: 900, stay: 500 }) }],
      ['細かい所を見たいときは、「＋」か、マウスのホイールで大きくします。右端のボタンで、全体に戻ります。', async (s) => { await s.look(null); await s.click(l('ズームイン'), { ms: 700, after: 250 }); await s.clickHere({ after: 500 }); await pause(1500)(s); await s.click(l('全体表示'), { ms: 500 }) }],
      ['「テーブル名のみ」にすると、どんな表があるかを、ひと目で見渡せます。', async (s) => { await s.look(null); await s.click(tool('テーブル名のみ'), { ms: 800 }); await s.settle(200) }],
      ['箱は、つかんで動かせます。囲みも一緒に動き、位置は自動で保存されます。', async (s) => { await s.click(tool('全カラム'), { ms: 500 }); await s.drag(table('在庫'), { by: [150, 10] }, { ms: 1500 }); await s.settle(200) }],
      ['「自動整列」は、対象ごとに横1列へ並べ直します。手で決めた位置は変わるので、ご注意ください。', async (s) => { await s.ring(tool('自動整列')) }],
    ] },
    { title: '表を対象に入れる', video: [
      ['左にある「仕入先の担当者」は、まだどの対象にも入っていません。', async (s) => { await s.look(box('仕入先の担当者'), 1.7, { at: [1, 0.5] }); await s.ring(box('仕入先の担当者')) }],
      ['このような表は、「未分類」という、灰色の囲みに入ります。', async (s) => { await s.ring(word('未分類')) }],
      ['所属は、図の下の一覧で決めます。', async (s) => { await s.look(null); await slide(s, t('未分類', { exact: true, tag: 'main span' }), 'center'); await s.ring(c('main .divide-y > div', { nth: -1 })) }],
      ['担当者の行の右にある欄を開いて、「仕入先」を選びます。', async (s) => { await s.look(owner, 1.5, { at: [0, 0.5] }); await s.click(owner, { ms: 700 }); await s.settle(100); await s.click(t('仕入先', { exact: true, tag: '[role="option"]' }), { ms: 600 }); await s.look(null) }],
      ['図に戻ると、1つの囲みに、表が2つ入りました。', async (s) => { await slide(s, c('main h1'), 'end'); await s.look(box('仕入先'), 1.6, { at: [0, 0.5] }); await s.ring(word('仕入先', 0)) }],
      ['選んだ時点で保存されるので、「保存」ボタンはありません。', async (s) => { await s.trace([box('仕入先の担当者')], { ms: 900 }) }],
      ['合う対象が無ければ、同じ欄の一番下から、新しい対象を作れます。', async (s) => { await s.trace([word('仕入先', 0), word('発注', 0)], { ms: 800, stay: 500 }) }],
      ['これで、仕入先の情報は、2つの表に分けて保管する、という形になりました。', async (s) => { await s.trace([box('仕入先の担当者'), box('仕入先')], { ms: 800, stay: 600 }) }],
    ] },
    { title: 'つながりを足す', video: [
      ['ただ、担当者の表からは、まだ線が出ていません。', async (s) => { await s.look(box('仕入先の担当者'), 1.8, { at: [1, 0.5] }); await s.ring(box('仕入先の担当者')) }],
      ['このままだと、どの仕入先の担当者なのかを、データからたどれません。', async (s) => { await s.trace([box('仕入先'), box('仕入先の担当者')], { ms: 900, stay: 600 }) }],
      ['この画面では、線を直接は引けません。データカタログで、項目の設定を変えます。', async (s) => { await s.look(null); await s.ring(t('データカタログ', { exact: true, tag: 'aside a, nav a' })) }],
      ['一覧で表の名前を押すと、データカタログの中身が開きます。', async (s) => { await slide(s, t('仕入先の担当者', { exact: true, tag: 'main a' }), 'center'); await s.click(t('仕入先の担当者', { exact: true, tag: 'main a' }), { ms: 700 }); await s.settle(500) }],
      ['仕入先の番号の行で、「編集」を押します。', async (s) => { await s.click(t('編集', { exact: true, tag: 'main button', nth: 1 }), { ms: 900 }); await s.settle(200) }],
      ['「参照先テーブル」は、番号の持ち主の表です。仕入先を選びます。', async (s) => { await s.look(dialog, 1.3, { at: [0.5, 0.7] }); await s.choose(c('#column-fk-table'), 'suppliers') }],
      ['「参照先カラム」は、相手の番号の項目です。選んだら、「保存」を押します。', async (s) => { await s.choose(c('#column-fk-column'), 'id'); await pause(700)(s); await s.click(dialogButton('保存'), { ms: 700 }); await s.settle(300) }],
      ['ER図に戻ると、担当者から仕入先へ、線がつながりました。', async (s, ctx) => { await s.look(null); await s.open(`${ctx.base}/er-diagram`); await s.look(box('仕入先'), 1.7, { at: [0, 0.4] }); await s.ring(word('supplier_id', 2)) }],
    ] },
    { title: 'つまずきやすい所と、コツ', video: [
      ['最後に、つまずきやすい所と、コツです。', async (s) => { await s.look(null) }],
      ['「テーブル未割当」と出るのは、対象は決めたものの、表がまだ無い、という印です。', async (s) => { await s.look(word('テーブル未割当', 1), 1.7); await s.ring(word('テーブル未割当', 1)) }],
      ['需要予測なら、結果をしまっておくのか、毎回計算するのかを、話し合うきっかけになります。', async (s) => { await s.point(word('テーブル未割当', 1), { ms: 900 }) }],
      ['しまう必要があるなら、データカタログで表を足し、同じ一覧で所属を選びます。', async (s) => { await s.look(null); await s.ring(t('データカタログ', { exact: true, tag: 'aside a, nav a' })) }],
      ['図が空のときも、先にデータカタログで、表を登録してください。', async (s) => { await s.trace([t('データカタログ', { exact: true, tag: 'aside a, nav a' }), box('発注')], { ms: 900, stay: 500 }) }],
      ['番号のほかに同じ項目が2つの表にあったら、片方で足りないかを確かめます。', async (s) => { await s.look(box('発注明細'), 1.6, { at: [0.3, 0.5] }); await s.trace([box('発注'), box('発注明細')], { ms: 900, stay: 700 }) }],
      ['両方に持つと、片方だけ直してしまうことがあるためです。', async (s) => { await s.trace([box('発注')], { ms: 900 }) }],
      ['見る順番にも、コツがあります。表の名前、つながり、細かい項目の順です。', async (s) => { await s.look(null); await order(1)(s); await pause(1500)(s); await order(2)(s); await pause(1200)(s); await order(3)(s) }],
      ['細かい項目から見始めると、足りない表に気づきにくくなるためです。', null],
      ['ER図の説明は、以上です。「キーのみ」にして、線を1本たどってみてください。', async (s) => { await s.hideBoard(); await s.ring(tool('キーのみ')) }],
    ] },
  ],
}
