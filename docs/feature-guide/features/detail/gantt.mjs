import { button, c, l, pause, points, ring, t } from '../dsl.mjs'

const bar = (title) => c(`[data-bar][aria-label^="${title}"]`)
/** 左の表の、作業の名前。 */
const name = (title) => c(`main button[title^="${title}"].cursor-text`)
const item = (text, more) => t(text, { tag: '[role^=menuitem]', ...more })
const option = (text) => t(text, { exact: true, tag: '[role=option]' })

const survey = '商品データの重複'
const trial = '発注業務の並行運用'

/** ガントの画面を開いて、全画面にする。 */
const gantt = async (s, ctx) => {
  await s.open(`${ctx.base}/tasks/gantt`)
  if (await s.has(button('全画面'), 1500)) await s.click(button('全画面'), { ms: 300, after: 200 })
}
const zoom = (label) => async (s) => { await s.click(button(label), { ms: 500 }); await s.settle(200) }

const uses = points('ガントチャートを使う場面', ['いつまでに何を終えるかを決める', '遅れている作業に、早めに気づく', '日程を変えたときの、影響を確かめる'])
const tips = points('うまく使うコツ', ['1つの作業は、長くても2週間まで', '順番が決まっている作業だけをつなぐ', '週に1回、進み具合と日程を直す'])

/** 日程の無い行で、日付をなぞって棒を描く。日付は「要件定義書」の棒の始まりから数える（1日 = 14px）。 */
async function draw(s, title, from, to) {
  const [base, row] = [await s.box(bar('要件定義書の作成')), await s.box(name(title))]
  const y = row.y + row.height / 2
  await s.moveTo(base.x + from * 14 + 7, y)
  await s.page.mouse.down()
  await s.moveTo(base.x + to * 14 + 7, y, 1500)
  await s.page.mouse.up()
  await pause(400)(s)
}

export default {
  purpose: 'やることを小さく分けて、日程を横棒で並べます。計画の作り方から、遅れの見つけ方まで説明します。',
  /** 節目の見本。要件定義の終わりの日に、承認会議を置く。 */
  prepare: async (ctx) => {
    const { tasks } = await ctx.get(`/projects/${ctx.id}/tasks`)
    if (tasks.some((task) => task.title === '要件定義の承認会議')) return
    const before = tasks.find((task) => task.title.startsWith('要件定義書の作成'))
    const day = before.dueDate.slice(0, 10)
    const meeting = await ctx.post(`/projects/${ctx.id}/tasks`, { title: '要件定義の承認会議', issueType: 'TASK', status: 'OPEN', priority: 'HIGH', parentId: before.parentId, milestone: '要件定義の承認', startDate: day, dueDate: day, assigneeName: '田中 誠' })
    await ctx.post(`/tasks/${meeting.id}/dependencies`, { predecessorId: before.id })
  },
  chapters: [
    {
      title: 'ガントチャートでできること',
      video: [
        ['ガントチャートの使い方を、くわしく説明します。', async (s, ctx) => { await gantt(s, ctx); }],
        ['ガントチャートは、やることと日程を、横棒で並べた表です。', async (s) => { await s.click(button('月'), { ms: 300 }); await s.trace([name('現状調査'), bar('現状調査'), bar('未来ERP導入準備'), bar('トライアル運用')], { ms: 400, stay: 250 }) }],
        ['左に作業の名前、右に日付が並んでいます。', async (s) => { await s.trace([name('要件定義書の作成'), bar('要件定義書の作成')], { ms: 500, stay: 600 }) }],
        ['棒の左の端が始める日、右の端が終える日です。', async (s) => { await s.look(bar('要件定義書の作成'), 1.8, { at: [1.5, 0.5] }); await s.point(bar('要件定義書の作成'), { dx: 0.02, ms: 400 }); await pause(600)(s); await s.point(bar('要件定義書の作成'), { dx: 0.98, ms: 500 }) }],
        ['これは、食品会社の発注業務を改善する、全体の計画です。', async (s) => { await s.look(null); await s.trace([bar('GAP分析'), bar('要件定義書の作成'), bar('在庫データ'), bar(trial)], { ms: 400, stay: 150 }) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、いつまでに何を終えるかを、関係者で決めるときです。', uses(1)],
        ['2つめは、予定より遅れている作業に、早めに気づきたいときです。', uses(2)],
        ['3つめは、日程を変えたとき、後ろの作業への影響を確かめるときです。', uses(3)],
      ],
    },
    {
      title: '画面の読み方',
      video: [
        ['では、画面の読み方を見ていきましょう。', async (s, ctx) => { await s.open(ctx.base) }],
        ['左のメニューの「推進」の中から、ガントの画面を開きます。', async (s) => { await s.menu('WBS/ガント') }],
        ['右上の「全画面」を押すと、広く使えます。', async (s) => { await s.ring(button('全画面')); await pause(700)(s); await s.click(button('全画面')); await s.ring(null) }],
        ['日付の目盛りも、右上で変えられます。今回は、1週間ごとにします。', async (s) => { await s.ring(button('月')); await pause(1500)(s); await s.ring(null); await zoom('週')(s) }],
        ['左の表は、大きな仕事を、小さな作業に分けた一覧です。', async (s) => { await s.look(name('現状調査'), 1.9, { at: [0, 3] }); await s.trace([name('現状調査'), name('GAP分析')], { ms: 450, stay: 600 }) }],
        ['「現状調査」の下に、聞き取りや分析の作業が、1段下げて並んでいます。', async (s) => { await s.trace([name('購買部ヒアリング'), name('ASIS業務フロー作成'), name('GAP分析')], { ms: 400, stay: 500 }) }],
        ['このように仕事を分けた表を、WBSと呼びます。', async (s) => { await s.trace([name('未来ERP導入準備'), name('要件定義書の作成')], { ms: 400, stay: 500 }) }],
        ['名前の前の四角は、種類の色です。紫は「エピック」、大きなまとまりです。', async (s) => { await s.look(name('発注案の自動作成'), 1.9, { at: [0, 0] }); await s.ring(c('main span[title="エピック"]', { nth: 0 })) }],
        ['緑の「ストーリー」は、使う人から見た機能、青の「タスク」は、作業です。', async (s) => { await s.ring(c('main span[title="ストーリー"]', { nth: 0 })); await pause(2600)(s); await s.look(name('要件定義書の作成'), 1.9, { at: [0, 0] }); await s.ring(c('main span[title="タスク"]', { nth: 4 })) }],
        ['右側にある縦の赤い線が、今日の位置を表しています。', async (s) => { await s.look(bar('GAP分析'), 1.6, { at: [1, 0] }); await pointToday(s, 60); await s.moveTo(s.position.x, s.position.y + 330, 900) }],
        ['棒の濃い部分は、進んだ割合です。今日の線に届いていなければ、遅れぎみです。', async (s) => { await s.ring(bar('GAP分析')); await pause(1400)(s); await s.point(bar('GAP分析'), { dx: 0.6, ms: 900 }) }],
        ['灰色の細い棒は、親の仕事です。長さは、下の作業から自動で決まります。', async (s) => { await s.look(bar('未来ERP導入準備'), 1.35, { at: [0.5, 2] }); await s.ring(bar('未来ERP導入準備')) }],
        ['矢印は、前の作業が終わってから、次を始めるという順番です。', async (s) => { await s.ring(null); await s.trace([bar('GAP分析'), bar('要件定義書の作成')], { ms: 550, stay: 900 }) }],
        ['ひし形は、節目の日です。ここでは、要件定義の承認会議を表します。', async (s) => { await s.look(bar('要件定義の承認会議'), 1.9); await s.ring(bar('要件定義の承認会議')) }],
        ['左上の数字では、全体の進み具合と、終わる予定の日を確かめられます。', async (s) => { await s.look(t('終了予定', { nth: 0, tag: 'dt' }), 1.9); await s.trace([t('進捗', { exact: true, nth: 0, tag: 'dt' }), t('終了予定', { nth: 0, tag: 'dt' })], { ms: 450, stay: 900 }) }],
      ],
    },
    {
      title: '作業を加える',
      video: [
        ['次は、作業を加えます。商品データの重複を調べる作業を、例にします。', gantt],
        ['右上の「新規」を押すと、加えるものの種類を選べます。', async (s) => { await s.click(button('新規', { nth: 0 }), { ms: 500 }); await s.settle(200) }],
        ['まとまりなら「エピック」、1つ1つの作業なら「タスク」を選びます。', async (s) => { await s.ring(item('エピック')); await pause(2200)(s); await s.ring(item('タスク', { exact: true })) }],
        ['今回は、「未来ERP導入準備」の仕事を細かくしたいので、別のやり方にします。', async (s) => { await s.ring(null); await s.press('Escape'); await pause(300)(s); await s.look(name('未来ERP導入準備'), 1.7, { at: [0, 2] }); await s.point(name('未来ERP導入準備'), { ms: 500 }) }],
        ['名前の右に出る「＋」を押すと、その下に作業が加わります。', async (s) => { await s.ring(l('未来ERP導入準備にサブタスクを追加')); await pause(900)(s); await s.click(l('未来ERP導入準備にサブタスクを追加')); await s.look(null) }],
        ['右側に設定が開くので、名前を書きます。', async (s) => { await s.settle(200); await s.type('商品データの重複を調べる', 70) }],
        ['「担当者」を押すと、登録済みの関係者から選べます。', async (s) => { await s.look(l('の担当者'), 1.6); await s.click(l('の担当者'), { ms: 450 }) }],
        ['一覧に無い人は、名前を打ち込みます。今回は、発注担当の佐藤さんです。', async (s) => { await pause(1500)(s); await s.click(option('佐藤 美咲'), { ms: 550 }) }],
        ['「達成条件」には、何ができたら終わりかを書きます。', async (s) => { await s.look(null); await s.fill(l('達成条件'), '重複の一覧ができ、残すデータが決まっている', 45) }],
        ['終わりの形が決まっていると、終わったかどうかで迷いにくくなります。', async (s) => { await s.look(l('達成条件'), 1.6); await s.ring(l('達成条件')) }],
        ['変更は、その場で保存されます。閉じるだけで大丈夫です。', async (s) => { await s.look(null); await s.ring(l('閉じる')); await pause(500)(s); await s.click(l('閉じる')); await s.settle(200) }],
      ],
    },
    {
      title: '日程を決める、動かす',
      video: [
        ['加えたばかりの作業には、まだ棒がありません。日程を入れましょう。', null],
        ['右側の同じ高さの所で、始める日から終える日まで、横になぞります。', async (s) => { await s.point(name(survey), { ms: 400 }); await draw(s, survey, 10, 24) }],
        ['これで、期間が決まりました。', async (s) => { await s.ring(bar(survey)) }],
        ['棒の真ん中をつかんで動かすと、長さはそのままで、日程だけがずれます。', async (s) => { await pause(300)(s); await s.drag(bar(survey), { by: [56, 0] }, { ms: 1000 }); await s.settle(200) }],
        ['右の端をつかむと、終える日だけを変えられます。', async (s) => { await s.drag(bar(survey), { by: [28, 0] }, { fromAt: [0.99, 0.5], ms: 700 }); await s.settle(200) }],
        ['日付を数字で決めたいときは、棒を1回押します。', async (s) => { await s.click(bar(survey), { ms: 400 }); await s.settle(200) }],
        ['右側に設定が開き、「期間」の欄で、日付を直接変えられます。', async (s) => { await s.look(l('開始日'), 1.6); await s.trace([l('開始日'), l('期限')], { ms: 400, stay: 800 }) }],
        ['進み具合は、棒の下に出る小さな丸を、左右に動かして変えます。', async (s) => { await s.look(null); await s.click(l('閉じる'), { ms: 300 }); await s.point(bar('GAP分析'), { dx: 0.6, ms: 300 }); await s.drag(c('[data-bar][aria-label^="GAP分析"] [title*="ドラッグで変更"]'), { by: [44, 0] }, { ms: 600 }) }],
        ['間違えたら、コントロールキーを押しながらゼットを押すと、元に戻せます。', async (s) => { await pause(2200)(s); await s.page.keyboard.down('Control'); await s.press('KeyZ'); await s.page.keyboard.up('Control'); await s.settle(300); await s.ring(bar('GAP分析')) }],
        ['マックでは、コマンドキーを使います。加えた作業や、消した作業は戻せません。', async (s) => { await s.trace([bar('GAP分析'), bar(survey)], { ms: 550, stay: 700 }) }],
      ],
    },
    {
      title: '左の表で、すばやく直す',
      video: [
        ['細かい情報は、左の表の中でも直せます。', null],
        ['名前を押すと、その場で書き換えられます。エンターキーで決まります。', async (s) => { await s.look(name(survey), 1.6, { at: [0, 0] }); await s.click(name(survey), { ms: 400 }); await s.frame.evaluate(() => document.activeElement?.select?.()); await s.type('商品データの重複を洗い出す', 60); await s.press('Enter') }],
        ['「ステータス」を押すと、作業の状態を変えられます。', async (s) => { await s.look(name('現状調査'), 1.6, { at: [0, 4] }); await s.click(l('購買部ヒアリング（発注業務の現状把握）のステータス'), { ms: 500 }) }],
        ['作業が済んだら「処理済」、確認まで終わったら「完了」と使い分けます。', async (s) => { await s.ring(option('処理済')); await pause(2200)(s); await s.ring(null); await s.click(option('完了'), { ms: 400 }) }],
        ['見なくてよい作業は、名前の左の矢印で折りたためます。', async (s) => { await s.click(l('現状調査・GAP分析を折りたたむ'), { ms: 450 }); await pause(900)(s); await s.click(l('現状調査・GAP分析を展開')); await s.look(name(survey), 1.6, { at: [0, 0] }) }],
        ['左の端のつまみを上下に動かすと、並べ替えられます。', async (s) => { await s.point(name(survey), { ms: 500 }); await s.drag(c(`main div:has(> div button[title^="${survey}"]) [title^="ドラッグで並べ替え"]`, { nth: 0 }), name('マスタデータ移行計画'), { toAt: [0, -0.2], ms: 800 }); await s.settle(200) }],
        ['ほかの作業の上に重ねて離すと、その作業の下に入ります。', async (s) => { await s.trace([name(survey), name('マスタデータ移行計画')], { ms: 550, stay: 900 }) }],
        ['いくつもまとめて変えたいときは、左のチェックを付けます。', async (s) => { await s.look(null); for (const title of [survey, 'マスタデータ移行計画']) { await s.point(name(title), { ms: 400 }); await s.click(l('を選択', { within: `main div:has(> div > button[title^="${title}"])` }), { ms: 300 }) } }],
        ['下に出る帯で、担当者や優先度を、一度に変えられます。', async (s) => { await s.look(c('[role="toolbar"]'), 1.7); await s.trace([t('担当者', { exact: true, tag: '[role="toolbar"] button' }), t('優先度', { exact: true, tag: '[role="toolbar"] button' })], { ms: 450, stay: 600 }) }],
        ['ごみ箱を押すと、選んだ作業が、その下の作業ごと消えます。気をつけてください。', async (s) => { await s.ring(l('選択したタスクを削除')); await pause(2600)(s); await s.look(null); await s.click(l('選択を解除')) }],
      ],
    },
    {
      title: '順番をつなぐ',
      video: [
        ['次に、どの作業の後に、どの作業をするか、順番をつなぎます。', gantt],
        ['重複を調べ終わってから、データの移し替えの計画を立てることにします。', async (s) => { await s.trace([bar(survey), bar('マスタデータ移行計画')], { ms: 550, stay: 1100 }) }],
        ['棒にマウスを重ねると、右に小さな丸が出ます。', async (s) => { await s.look(bar(survey), 1.6, { at: [1, 1] }); await s.point(bar(survey), { dx: 0.9 }); await s.ring(c(`[data-bar][aria-label^="${survey}"] [title^="後続のタスクへ"]`)) }],
        ['この丸を押したまま、次の作業の棒まで引っぱります。', async (s) => { await s.ring(null); await s.point(bar(survey), { dx: 0.95, ms: 200 }); await s.drag(c(`[data-bar][aria-label^="${survey}"] [title^="後続のタスクへ"]`), bar('マスタデータ移行計画'), { toAt: [0.2, 0.5], ms: 800 }); await s.settle(200) }],
        ['矢印でつながりました。画面では、このつながりを「依存」と呼びます。', async (s) => { await s.trace([bar(survey), bar('マスタデータ移行計画')], { ms: 550, stay: 900 }) }],
        ['赤い点線の矢印は、順番と日程が合っていない所です。', async (s) => { await s.look(bar('在庫データ'), 1.6, { at: [0.2, 0] }); await s.point(bar('在庫データ'), { dx: 0.01, dy: -0.4 }) }],
        ['要件定義が終わる前に、在庫連携の設計が始まる計画になっています。', async (s) => { await s.point(bar('要件定義書の作成'), { dx: 0.98, ms: 800 }); await pause(1200)(s); await s.point(bar('在庫データ'), { dx: 0.02, ms: 800 }) }],
        ['矢印を押すと、何日早すぎるかが分かります。', async (s) => { await clickArrow(s, '要件定義書の作成'); await pause(600)(s); await s.ring(t('後続の日程が', { tag: '[role="dialog"] p' })) }],
        ['「ラグ」に数字を入れると、前の作業との間を、その日数だけ空けられます。', async (s) => { await s.ring(l('ラグ（日）')) }],
        ['左の欄では、同時に始めるなど、つながりの種類を変えられます。', async (s) => { await s.ring(l('依存タイプ')) }],
        ['では、在庫連携の設計を、要件定義の後ろまで動かします。', async (s) => { await s.ring(null); await s.press('Escape'); await s.look(null); const [first, next] = [await s.box(bar('要件定義書の作成')), await s.box(bar('在庫データ'))]; await s.drag(bar('在庫データ'), { by: [first.x + first.width - next.x, 0] }, { fromAt: [0.3, 0.5], ms: 800 }); await s.settle(100) }],
        ['点線が消えて、無理のない順番になりました。', async (s) => { await s.look(bar('在庫データ'), 1.6, { at: [0.2, 0] }); await s.trace([bar('要件定義書の作成'), bar('在庫データ')], { ms: 450, stay: 300 }) }],
      ],
    },
    {
      title: '計画を記録して、ずれを見る',
      video: [
        ['日程が決まったら、その時点の計画を記録しておきます。', async (s) => { await zoom('月')(s) }],
        ['「日程」を押して、「今の日程をベースラインに記録」を選びます。', async (s) => { await s.click(button('日程'), { ms: 450 }); await s.settle(200); await s.ring(item('今の日程をベースラインに記録')); await pause(500)(s); await s.ring(null); await s.click(item('今の日程をベースラインに記録')); await s.settle(300) }],
        ['「ベースライン」とは、くらべる基準にする、最初の計画のことです。', async (s) => { await s.look(bar('在庫データ'), 2, { at: [0.5, 0] }); await s.point(bar('要件定義書の作成'), { dy: 1.2 }) }],
        ['棒の下に付いた灰色の細い線が、記録した計画です。', async (s) => { await s.ring(l('ベースライン', { nth: 5 })) }],
        ['ここで、要件定義が3週間延びたとします。右の端を動かします。', async (s) => { await s.look(null); await s.drag(bar('要件定義書の作成'), { by: [105, 0] }, { fromAt: [0.98, 0.5], ms: 1000 }); await s.settle(200) }],
        ['後ろの作業も、つながった順に、自動でずれました。', async (s) => { await s.trace([bar('要件定義書の作成'), bar('在庫データ'), bar(trial)], { ms: 450, stay: 500 }) }],
        ['「終了予定」には、最初の計画より何日遅れるかが出ます。', async (s) => { await s.look(t('終了予定', { nth: 0, tag: 'dt' }), 2); await s.ring(t('計画より', { nth: 0, tag: 'dd' })) }],
        ['早く分かれば、人を増やすか、範囲をしぼるかを、先に話し合えます。', async (s) => { await s.look(bar(trial), 1.7); await s.ring(bar(trial)) }],
        ['日程を前に戻しても、後ろの作業は自動では戻りません。', async (s) => { await s.look(null); await s.trace([bar('要件定義書の作成'), bar('在庫データ')], { ms: 500, stay: 400 }) }],
        ['記録し直すと、前の計画は上書きされます。関係者と合意したときに使います。', async (s) => { await s.click(button('日程'), { ms: 450 }); await s.settle(200); await s.ring(item('今の日程でベースラインを更新')) }],
      ],
    },
    {
      title: '遅らせてはいけない作業を見つける',
      video: [
        ['計画の中には、遅れると、全体の終わりまで遅れる作業があります。', async (s) => { await s.press('Escape') }],
        ['「日程」を押して、「クリティカルパス」に印を付けます。', async (s) => { await s.click(button('日程'), { ms: 450 }); await s.settle(200); await s.click(item('クリティカルパス'), { ms: 500 }) }],
        ['赤い枠の棒が、その作業です。GAP分析から、トライアルまで続いています。', async (s) => { await s.press('Escape'); await pause(300)(s); await s.trace([bar('GAP分析'), bar('要件定義書の作成'), bar('在庫データ'), bar(trial)], { ms: 450, stay: 400 }) }],
        ['枠の無い作業には、日数の余裕があります。', async (s) => { await s.ring(bar('マスタデータ移行計画')) }],
        ['何日の余裕があるかは、「列」で「余裕」を選ぶと、表に出ます。', async (s) => { await s.click(button('列'), { ms: 400 }); await s.settle(200); await s.click(item('余裕'), { ms: 450 }); await s.press('Escape') }],
        ['数字が0の作業は、1日も遅らせられないという意味です。', async (s) => { await s.look(t('余裕', { exact: true, tag: 'main button' }), 1.7, { at: [0, 4] }); await s.point(t('0 日', { exact: true, tag: 'main span', nth: 0 })) }],
        ['人手が足りないときは、余裕の少ない作業から、人を回します。', async (s) => { await s.trace([t('0 日', { exact: true, tag: 'main span', nth: 0 }), t('0 日', { exact: true, tag: 'main span', nth: 1 })], { ms: 450, stay: 700 }) }],
      ],
    },
    {
      title: '見る人に合わせて、見方を変える',
      video: [
        ['同じ計画を、見る人に合わせて、並べ直すこともできます。', null],
        ['上の「エピック別」を押すと、大きなまとまりごとに分かれます。', async (s) => { await s.click(button('エピック別'), { ms: 500 }); await s.settle(300) }],
        ['「スプリント別」は、2週間などの、短い区切りごとの表示です。', async (s) => { await s.click(button('スプリント別'), { ms: 450 }); await s.settle(300) }],
        ['「担当者別」にすると、仕事が重なっている人に気づきやすくなります。', async (s) => { await s.click(button('担当者別'), { ms: 450 }); await s.settle(300); await zoom('月')(s) }],
        ['「絞り込み」では、担当者や状態で、必要なものだけを残せます。', async (s) => { await s.click(t('絞り込み', { tag: 'main button' }), { ms: 450 }); await s.settle(200); await s.trace([item('ステータス'), item('担当者')], { ms: 500, stay: 300 }) }],
        ['会議の前に「期限切れだけ」に印を付けると、遅れた作業を確かめられます。', async (s) => { await s.ring(item('期限切れだけ')) }],
        ['「完了を隠す」に印を付けると、残りの作業だけになります。', async (s) => { await s.ring(null); await s.click(item('完了を隠す'), { ms: 500 }); await pause(700)(s); await s.press('Escape') }],
        ['よく使う見方は、上の「＋」を押して、名前を付けておきます。', async (s) => { await s.click(c('button[aria-label="ビューを追加"]'), { ms: 500 }); await s.type('担当者別の残り', 80); await s.press('Enter') }],
        ['この見方は、自分だけに保存されます。ほかの人の画面は変わりません。', async (s) => { await s.look(button('担当者別の残り'), 1.8); await s.ring(button('担当者別の残り')) }],
      ],
    },
    {
      title: 'ほかの画面とつなぐ',
      video: [
        ['ほかの画面とのつながりも、見ておきましょう。', async (s) => { await s.click(button('WBS'), { ms: 300 }) }],
        ['棒を押して開く設定には、「予定工数」と「実績工数」があります。', async (s) => { await s.click(bar('要件定義書の作成'), { ms: 450 }); await s.settle(200); await s.trace([l('予定工数'), l('実績工数')], { ms: 500, stay: 400 }) }],
        ['工数は、作業にかかる時間です。入れておくと、上に合計の見込みが出ます。', async (s) => { await s.ring(l('予定工数')); await pause(2400)(s); await s.ring(null); await s.point(c('main dl > div', { nth: -1 }), { ms: 550 }) }],
        ['「詳細ページ」では、コメントのやり取りや、資料の添付ができます。', async (s) => { await s.look(t('詳細ページ'), 1.6); await s.ring(t('詳細ページ')) }],
        ['課題を整理した「イシューツリー」から、作業をまとめて作ることもできます。', async (s) => { await s.look(null); await s.click(l('閉じる'), { ms: 400 }); await s.click(button('縮小'), { ms: 400 }); await s.settle(200); await s.ring(t('イシューツリーから生成', { tag: 'main button' })) }],
        ['ツリーに書いた打ち手が、そのまま作業になります。日程は、後から入れます。', async (s) => { await s.ring(null); await s.click(t('イシューツリーから生成', { tag: 'main button' }), { ms: 500 }); await s.settle(200); await s.point(c('[role=menuitem]', { nth: 0 })) }],
      ],
    },
    {
      title: 'うまく使うコツ',
      video: [
        ['最後に、うまく使うコツを3つ紹介します。', async (s) => { await s.press('Escape') }],
        ['1つめは、1つの作業を、長くても2週間までに分けること。', async (s) => { await tips(0)(s); await tips(1)(s) }],
        ['大きいままだと、進んでいるのか、止まっているのかが見えません。', null],
        ['2つめは、順番が決まっている作業だけを、矢印でつなぐこと。', tips(2)],
        ['つなぎすぎると、1つ動かしただけで、あちこちがずれてしまいます。', null],
        ['3つめは、週に1回、進み具合と日程を直すこと。', tips(3)],
        ['古いままの計画では、遅れに気づけません。定例会議の前に直すのがおすすめです。', async (s) => { await pause(2500)(s); await s.hideBoard() }],
        ['ガントチャートの説明は、以上です。まずは、今月の作業を3つ並べてみてください。', async (s) => { await s.trace([bar('GAP分析'), bar('要件定義書の作成'), bar(survey)], { ms: 550, stay: 700 }) }],
      ],
    },
  ],
}

/** 今日の線の上（表の1段めから下へ dy）に、カーソルを置く。 */
async function pointToday(s, dy) {
  const line = await s.frame.evaluate(() => { const box = document.querySelector('main .bg-red-400').getBoundingClientRect(); return { x: box.left, y: box.top } })
  const { scale, x, y } = s.view
  await s.moveTo(line.x * scale + x, line.y * scale + y + dy, 900)
}

/** ある作業から出ている矢印を押す（線の、曲がった先の横の部分）。 */
async function clickArrow(s, from) {
  const start = await s.box(bar(from))
  const { scale } = s.view
  await s.moveTo(start.x + start.width - 40 * scale, start.y + start.height / 2 + 18 * scale)
  await pause(300)(s)
  await s.clickHere()
}
