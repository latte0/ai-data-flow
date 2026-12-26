import { c, dialogButton, go, l, pause, points, ring, t } from '../dsl.mjs'

/** 図の上にある、出す帯を選ぶボタン。 */
const roleMenu = t('ロール', { tag: 'main button', nth: 0 })

const uses = points('ロールを使う場面', ['業務の図に、担当ごとの帯を用意する', '人の仕事と、システムの仕事を分ける', '担当ごとの責任や目標を決める'])
const tips = points('決め方のコツ', ['人の名前にせず、部署や役割の名前にする', '細かく分けすぎない', '足す前に、似たロールがないか確かめる'])

/** 担当の四角。0:営業部 1:購買部 2:倉庫 3:基幹システム 4:未来ERP 5:経理部 6:会計システム */
const name = (text) => t(text, { exact: true, tag: 'main h3' })
const typeSelect = c('[role="dialog"] [role="combobox"]', { nth: 0 })
const linkSelect = c('[role="dialog"] [role="combobox"]', { nth: 1 })
const option = (text) => t(text, { tag: '[role="option"]' })
const color = (nth) => c('[role="dialog"] button.rounded-full', { nth })
const lane = (text) => t(text, { exact: true, tag: '.react-flow__node span, .react-flow__node div' })
const node = (text) => t(text, { tag: '.react-flow__node' })
/** 四角の右上のボタン（鉛筆 = 0、ごみ箱 = 1）。 */
const tool = (card, nth) => c(`main .grid > div:nth-child(${card + 1}) button`, { nth })
const roleDialog = c('[role="dialog"]')

export default {
  purpose: '業務を受け持つ担当を「ロール」として登録します。業務の図の帯になる担当の、作り方と、決め方のコツを説明します。',
  // 「会計システム」を、担当とつなぐ例に使う
  prepare: async (ctx) => {
    await ctx.post(`/projects/${ctx.id}/systems`, { name: '会計システム', kind: 'PERIPHERAL', description: '仕入先への支払いを管理する' })
  },
  chapters: [
    {
      title: 'ロールでできること',
      video: [
        ['ロールの使い方を、くわしく説明します。', go('/roles')],
        ['ロールは、仕事を受け持つ「担当」のことです。', async (s) => { await s.trace([name('営業部'), name('購買部'), name('倉庫')], { ms: 600, stay: 300 }) }],
        ['「営業部」や「倉庫」のような人の担当と、システムの担当があります。', async (s) => { await s.trace([name('営業部'), name('倉庫'), name('基幹システム')], { ms: 700, stay: 600 }) }],
        ['ここで登録した担当が、業務の図では、横に伸びる帯になります。', async (s, ctx) => { await s.open(`${ctx.base}/flows/${ctx.asis}`); await s.trace([lane('営業部'), lane('購買部'), lane('基幹システム')], { ms: 400, stay: 200 }) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、業務の図を描く前に、担当ごとの帯を用意するときです。', uses(1)],
        ['2つめは、人の仕事と、システムの仕事を分けて考えるときです。', uses(2)],
        ['3つめは、それぞれの担当の責任や目標を、はっきりさせるときです。', uses(3)],
      ],
    },
    {
      title: '画面の読み方',
      video: [
        ['まず、画面の読み方を見ていきましょう。', async (s, ctx) => { await s.open(ctx.base) }],
        ['左のメニューから「ロール」を開きます。', async (s) => { await s.menu('ロール') }],
        ['四角1つが、1つの担当です。いまは5つ登録されています。', async (s) => { await s.trace([name('営業部'), name('購買部'), name('倉庫'), name('基幹システム'), name('未来ERP')], { ms: 450, stay: 200 }) }],
        ['名前の下に、人か、システムかが出ます。', async (s) => { await s.look(name('購買部'), 1.7, { at: [-0.5, 4.5] }); await s.ring(t('人', { exact: true, tag: 'main span', nth: 1 })) }],
        ['その下が、何を受け持つ担当なのかの説明です。', ring(t('発注量の算定'))],
        ['システムの担当には、どのシステムのことかも書かれています。', ring(t('（周辺システム）', { nth: 0 }))],
        ['丸い印の色は、業務の図で使う帯の色です。', async (s) => { await s.trace([t('スイムレーンカラー', { nth: 0 }), t('スイムレーンカラー', { nth: 1 }), t('スイムレーンカラー', { nth: 3 })], { ms: 500, stay: 400 }) }],
        ['右上には、直すための鉛筆と、消すためのごみ箱があります。', async (s) => { await s.trace([tool(1, 0), tool(1, 1)], { ms: 700, stay: 600 }) }],
      ],
    },
    {
      title: '人の担当を足す',
      video: [
        ['支払いの業務も調べることになったので、「経理部」を足します。', go('/roles')],
        ['右上の「ロール追加」を押します。', async (s) => { await s.click(t('ロール追加', { tag: 'main button' }), { ms: 800 }); await s.settle(100) }],
        ['名前に「経理部」と入れます。', async (s) => { await s.look(roleDialog, 1.35); await s.fill(l('顧客'), '経理部', 200) }],
        ['人の名前ではなく、部署や役割の名前にしておくのがおすすめです。', ring(l('顧客'))],
        ['人の名前にすると、担当が替わるたびに、図も直すことになります。', async (s) => { await s.point(typeSelect, { ms: 900 }) }],
        ['種別は「人」のままにして、説明に受け持つ仕事を書きます。', async (s) => { await s.ring(typeSelect); await pause(900)(s); await s.ring(null); await s.fill(l('ロールの説明'), '仕入先への支払いを担当する', 110) }],
        ['説明があると、後から図を見る人にも、受け持つ範囲が伝わります。', ring(l('ロールの説明'))],
        ['色は、ほかの担当と違うものを選ぶと、図で見分けやすくなります。', async (s) => { await pause(1200)(s); await s.click(color(5), { ms: 900 }) }],
        ['「作成」を押すと、一覧の最後に加わります。', async (s) => { await s.click(dialogButton('作成'), { ms: 600 }); await s.look(null); await s.settle(100); await s.ring(name('経理部')) }],
      ],
    },
    {
      title: 'システムの担当を足す',
      video: [
        ['次は、支払いに使う会計システムを、担当として足します。', null],
        ['同じように「ロール追加」を押して、名前を入れます。', async (s) => { await s.click(t('ロール追加', { tag: 'main button' }), { ms: 600 }); await s.settle(100); await s.fill(l('顧客'), '会計システム', 90) }],
        ['今度は、種別で「システム」を選びます。', async (s) => { await s.look(roleDialog, 1.35); await s.click(typeSelect, { ms: 500 }); await s.click(option('システム'), { ms: 500 }) }],
        ['人でもシステムでもない担当には、「その他」を選べます。', ring(typeSelect)],
        ['「システム」を選ぶと、「紐付けシステム」の欄が出てきます。', async (s) => { await pause(300)(s); await s.ring(linkSelect) }],
        ['ここで、「システム」の画面に登録したものを選びます。', async (s) => { await s.click(linkSelect, { ms: 500 }); await pause(700)(s); await s.click(option('会計システム'), { ms: 600 }) }],
        ['つないでおくと、同じシステムの話だと、ほかの画面からも分かります。', async (s) => { await s.ring(linkSelect); await pause(1500)(s); await s.fill(l('ロールの説明'), '支払いのデータを管理する', 70) }],
        ['色を選んで、「作成」を押します。', async (s) => { await s.click(color(7), { ms: 300, after: 100 }); await s.click(dialogButton('作成'), { ms: 300 }); await s.look(null); await s.settle(100) }],
        ['つないだシステムの名前が、担当の説明の下に出ました。', async (s) => { await s.point(name('会計システム'), { ms: 600 }); await s.ring(t('会計システム', { tag: 'main span', nth: 0 })) }],
      ],
    },
    {
      title: '業務の図で確かめる',
      video: [
        ['足した担当が、業務の図の中でどう見えるのかを、図を開いて確かめましょう。', async (s, ctx) => { await s.open(`${ctx.base}/flows/${ctx.asis}`) }],
        ['図に出ているのは、作業を受け持つ担当の帯だけです。足したばかりの担当は、まだ出ません。', async (s) => { await s.trace([lane('購買部'), lane('基幹システム')], { ms: 700, stay: 700 }) }],
        ['上の「ロール」を押すと、すべての担当が、一覧で出ます。', async (s) => { await s.click(roleMenu, { ms: 800 }); await pause(300)(s); await s.look(t('表示するロール', { nth: 0 }), 1.5, { at: [1.2, 5] }) }],
        ['出したい担当の、名前の左に印を付けます。「経理部」と「会計システム」です。', async (s) => { await s.click(t('経理部', { exact: true, tag: 'main label span' }), { ms: 800 }); await pause(500)(s); await s.click(t('会計システム', { exact: true, tag: 'main label span' }), { ms: 800 }) }],
        ['図の下のほうに、2つの帯が増えました。', async (s) => { await s.look(null); await s.click(t('閉じる', { exact: true, tag: 'main button', nth: 0 }), { ms: 500 }); await s.trace([lane('経理部'), lane('会計システム')], { ms: 500, stay: 200 }) }],
        ['帯の中に作業を置くと、その担当の仕事になります。', async (s) => { await s.trace([lane('購買部'), node('発注量をExcelで算定')], { ms: 600, stay: 300 }) }],
        ['もう一度「ロール」を開いて、「図で使うロールだけ」を押すと、元の見え方に戻ります。', async (s) => { await s.click(roleMenu, { ms: 700 }); await pause(500)(s); await s.click(t('図で使うロールだけ', { exact: true, tag: 'main button' }), { ms: 800 }) }],
      ],
    },
    {
      title: '直すとき、消すとき',
      video: [
        ['登録した担当は、後から直せます。', go('/roles')],
        ['右上の鉛筆の印を押すと、名前や色を変えられます。', async (s) => { await s.click(tool(5, 0), { ms: 900 }); await s.settle(200); await s.look(roleDialog, 1.35) }],
        ['変えたら「保存」を押します。図の帯にも、同じ名前と色が出ます。', async (s) => { await s.fill(l('ロールの説明'), '支払いと請求書の確認を担当する', 70); await s.click(dialogButton('保存'), { ms: 600 }); await s.settle(200); await s.look(null) }],
        ['その隣のごみ箱を押すと、担当を消せます。', async (s) => { await s.point(tool(5, 1), { ms: 800 }); await s.ring(tool(5, 1)) }],
        ['消しても、図の中の作業は残ります。ただし、「未割当」の帯に移ります。', async (s) => { await s.trace([name('購買部'), name('倉庫')], { ms: 900, stay: 900 }) }],
        ['消す前に、図の中で使っていないかを確かめてください。', async (s) => { await s.point(tool(1, 1), { ms: 900 }); await s.ring(tool(1, 1)) }],
      ],
    },
    {
      title: '担当ごとの責任を決める',
      video: [
        ['担当ごとの責任も、決めて残せます。', async (s, ctx) => { await s.open(`${ctx.base}/stakeholder-management`); await s.point(t('主な責任', { nth: 1 }), { ms: 300 }) }],
        ['「ステークホルダーマネジメント」の、下のほうにある欄です。', ring(t('購買部', { exact: true, tag: 'main h4' }))],
        ['名前の隣の印は、どの業務に関わる担当かを表しています。', async (s) => { await s.look(c('main textarea', { nth: 4 }), 1.2); await s.ring(l('領域: 発注')) }],
        ['「購買部」なら、責任は、欠品をなくし、在庫を増やしすぎないことです。', ring(c('main textarea', { nth: 3 }))],
        ['10万円未満の発注は担当者が決め、それ以上は部長が承認します。', ring(c('main textarea', { nth: 4 }))],
        ['書き直したら、右の「保存」を押します。', async (s) => { await s.ring(t('保存', { exact: true, tag: 'main button', nth: 1 })) }],
        ['誰がどこまで決めてよいかを書いておくと、承認の流れを考えやすくなります。', async (s) => { await s.trace([c('main textarea', { nth: 4 }), c('main textarea', { nth: 5 })], { ms: 800, stay: 700 }) }],
      ],
    },
    {
      title: '決め方のコツ',
      video: [
        ['最後に、ロールの決め方のコツを3つ紹介します。', go('/roles')],
        ['1つめは、部署や役割の名前にすることです。', async (s) => { await tips(0)(s); await tips(1)(s) }],
        ['2つめは、細かく分けすぎないことです。帯が増えると、図が読みにくくなります。', tips(2)],
        ['3つめは、足す前に、似たロールがないかを確かめることです。', tips(3)],
        ['同じ名前は登録できませんが、似た名前は登録できてしまうためです。', null],
        ['別のプロジェクトで同じ担当を使うときは、「エクスポート」でファイルにできます。', async (s) => { await s.hideBoard(); await s.point(t('エクスポート', { tag: 'main button' }), { ms: 800 }); await s.ring(t('エクスポート', { tag: 'main button' })) }],
        ['ロールの説明は、以上です。まず、業務に関わる部署を並べてみてください。', async (s) => { await s.trace([name('営業部'), name('購買部'), name('倉庫')], { ms: 700, stay: 400 }) }],
      ],
    },
  ],
}
