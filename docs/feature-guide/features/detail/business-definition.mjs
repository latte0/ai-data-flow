import { button, c, dialogButton, go, l, pause, points, t } from '../dsl.mjs'

const uses = points('業務定義シートを使う場面', ['仕事を引き継ぐ相手に、全体を伝える', '聞き取りの抜けを見つける'])
const tips = points('うまく書くコツ', ['手順より先に、目的を書く', '1行の手順に、1つの動作だけを書く', 'いつもと違うときの動きを聞く'])

/** 表のます目。row は上から何行目か、column は左から何列目か（1=業務フロー名、2=目的、3=担当、4=INPUT、5=DO、6=OUTPUT、7=頻度、8=システム）。 */
const cell = (row, column, inside = '') => c(`main tbody tr:nth-child(${row}) td:nth-child(${column}) ${inside}`.trim())
const row = (number) => c(`main tbody tr:nth-child(${number})`)
const head = (text) => t(text, { exact: true, tag: 'main th' })
/** 並べ替えるときに押す所（見出しの文字の部分だけがボタンになっている）。 */
const sorter = (text) => t(text, { exact: true, tag: 'main th button' })
/** 「編集」で開く画面の欄。 */
const line = (nth) => c('[role="dialog"] input:not([type="file"])', { nth }) // 0=目的、1=頻度、2=トリガー
const area = (nth) => c('[role="dialog"] textarea', { nth }) // 0=手順、1=関係者、2=例外処理、3=暗黙知メモ
const node = (text) => t(text, { tag: '.react-flow__node' })

const CHECK = 4 // 検収業務の行
const openCheck = async (s) => { await s.click(cell(CHECK, 5, 'button'), { ms: 500 }); await s.settle(200) }

/** 案件のトップを開く。左のメニューは、会議や業務フローの名前が後から出て下へずれるので、出そろうまで待つ。 */
const home = async (s, ctx) => {
  await s.open(ctx.base)
  for (const text of ['発注DX週次定例', '調達']) await s.has(t(text, { tag: 'aside span, aside a, aside button, nav span, nav a, nav button' }), 3000)
}

export default {
  purpose: '業務ごとに、目的・担当・手順・受け渡す情報を1行にまとめた表です。引き継ぎや、聞き取りの抜けの確認に使えます。',
  // 作業に付けた情報（INPUT・OUTPUT）と、まだ書きかけの「検収業務」を足しておく
  prepare: async (ctx) => {
    const types = await ctx.get(`/projects/${ctx.id}/information-types`)
    const link = (name, direction) => ({ informationTypeId: types.find((item) => item.name === name).id, direction })
    const areas = await ctx.get(`/projects/${ctx.id}/sub-projects`)
    for (const [flowId, links] of [
      [ctx.asis, { 受注見込みを連絡: [link('受注見込みリスト', 'OUTPUT')], 在庫数を目視確認: [link('受注見込みリスト', 'INPUT'), link('在庫データ', 'INPUT')], 発注書を: [link('発注書', 'OUTPUT')] }],
      [ctx.tobe, { 需要予測: [link('受注見込みリスト', 'INPUT'), link('在庫データ', 'INPUT'), link('需要予測', 'OUTPUT')], 発注データを: [link('発注書', 'OUTPUT')] }],
    ]) {
      const flow = await ctx.get(`/business-flows/${flowId}`)
      for (const [label, value] of Object.entries(links)) {
        await ctx.put(`/business-flows/${flowId}/nodes/${flow.nodes.find((item) => item.label.startsWith(label)).id}/information-links`, { links: value })
      }
    }
    const check = await ctx.post('/business-flows', { projectId: ctx.id, name: '検収業務（現状）', kind: 'ASIS', description: '荷物の到着から在庫の登録まで', subProjectId: areas.find((item) => item.name === '検収')?.id })
    await ctx.put(`/business-flows/${check.id}/definition`, { frequency: '毎日', system: '基幹システム' })
  },
  chapters: [
    {
      title: '業務定義シートでできること',
      video: [
        ['業務定義シートの使い方を、くわしく説明します。', home],
        ['左のメニューから「業務定義シート」を開きます。', async (s) => { await s.menu('業務定義シート') }],
        ['1つの業務を1行にして、目的や担当、手順を並べた表です。', async (s) => { await s.trace([row(1), row(2)], { ms: 900, stay: 700 }) }],
        ['業務フローの図では見えにくい「何のための仕事か」を、言葉で残せます。', async (s) => { await s.ring(cell(1, 2)) }],
        ['図を読み慣れていない人にも、仕事の中身を伝えやすくなります。', async (s) => { await s.ring(cell(1, 5, 'span')) }],
        ['使う場面は、主に2つです。', uses(0)],
        ['1つめは、仕事を引き継ぐ相手に、全体を伝えるときです。', uses(1)],
        ['2つめは、聞き取りの抜けを見つけるときです。空いた欄が目印になります。', uses(2)],
      ],
    },
    {
      title: '表の読み方',
      video: [
        ['表の読み方から見ていきましょう。', go('/business-definition')],
        ['行は、業務フローから自動で作られます。ここで足す手間はありません。', async (s) => { await s.trace([cell(1, 1), cell(2, 1), cell(CHECK, 1)], { ms: 600, stay: 450 }) }],
        ['名前の左の印は、「ASIS」が今のやり方、「TOBE」が目指すやり方です。', async (s) => { await s.look(cell(1, 1), 1.9, { at: [0.5, 1.5] }); await s.ring(t('ASIS', { exact: true, tag: 'main td span', nth: 0 })); await pause(2600)(s); await s.ring(t('TOBE', { exact: true, tag: 'main td span', nth: 0 })) }],
        ['字下げされた行は、上の業務の一部を、くわしくしたものです。', async (s) => { await s.ring(t('└─', { exact: true })) }],
        ['右へ順に、目的、担当、受け取る情報、手順、渡す情報と並びます。', async (s) => { await s.look(null); await s.trace([head('目的'), head('担当'), head('INPUT'), head('DO'), head('OUTPUT')], { ms: 350, stay: 300 }) }],
        ['手順の欄には、最初の手順と、全部でいくつあるかが出ます。', async (s) => { await s.look(cell(1, 5), 1.8); await s.ring(cell(1, 5, 'span')) }],
        ['表を右へ動かすと、頻度と、使っているシステムも見えます。', async (s) => { await s.look(null); await s.ring(head('システム')) }],
        ['長い文は途中で切れます。全文は、後で説明する「編集」で読めます。', async (s) => { await s.ring(cell(1, 8, 'input')) }],
      ],
    },
    {
      title: '空いている欄を埋める',
      video: [
        ['届いた品物を確かめる「検収」の業務を、埋めてみましょう。', go('/business-definition')],
        ['この行は、目的と担当が、まだ空いています。', async (s) => { await s.look(cell(CHECK, 2), 1.6); await s.trace([cell(CHECK, 2), cell(CHECK, 3)], { ms: 450, stay: 250 }) }],
        ['空いた欄は、まだ聞けていないことです。次の聞き取りの宿題になります。', async (s) => { await s.ring(cell(CHECK, 2)); await pause(2600)(s); await s.ring(cell(CHECK, 3)) }],
        ['目的の欄を押して、そのまま書き込みます。', async (s) => { await s.ring(null); await s.fill(cell(CHECK, 2, 'input'), '数と品質を確かめる', 90) }],
        ['担当には、責任を持つ部署か、人の名前を入れます。', async (s) => { await s.fill(cell(CHECK, 3, 'input'), '倉庫', 260) }],
        ['確かでないときは、思い込みで埋めず、空けたままにしておきます。', async (s) => { await s.ring(cell(CHECK, 3, 'input')) }],
        ['保存のボタンはありません。ほかの場所を押すと、自動で保存されます。', async (s) => { await s.look(null); await pause(1200)(s); await s.away() }],
        ['頻度とシステムの欄も、同じように、その場で直せます。', async (s) => { await s.ring(cell(CHECK, 7, 'input')); await pause(1800)(s); await s.ring(cell(CHECK, 8, 'input')) }],
      ],
    },
    {
      title: '手順をくわしく書く',
      video: [
        ['次は、仕事の手順を書きます。', go('/business-definition')],
        ['手順の欄の「編集」を押すと、くわしい入力の画面が開きます。', async (s) => { await s.ring(cell(CHECK, 5, 'button')); await pause(700)(s); await s.ring(null); await openCheck(s) }],
        ['手順は、1行に1つずつ、順番に書きます。', async (s) => { await s.look(area(0), 1.6); await s.fill(area(0), '荷物を受け取る\n納品書と数を照らし合わせる\n在庫を登録する', 40) }],
        ['「数を照らし合わせる」のように、動作で終わる文にすると伝わります。', async (s) => { await s.ring(area(0)) }],
        ['「トリガー」は、この仕事が始まるきっかけのことです。', async (s) => { await s.look(line(2), 1.6); await s.fill(line(2), '荷物が届いたとき', 90) }],
        ['「次工程」には、この後に仕事を受け取る担当を、一覧から選びます。', async (s) => { await s.click(c('[role="dialog"] [role="combobox"]', { nth: -1 }), { ms: 600 }); await pause(500)(s); await s.click(t('購買部', { exact: true, tag: '[role="option"]' }), { ms: 450 }) }],
        ['一覧にない担当は、横の「＋」で足します。業務フローの担当にも増えます。', async (s) => { await s.ring(l('ロールを追加', { nth: -1 })) }],
        ['「関係者」には、仕事に関わる部署や、社外の相手を書いておきます。', async (s) => { await s.look(area(1), 1.6); await s.fill(area(1), '購買部、倉庫、仕入先', 70) }],
        ['「例外処理」には、数が合わないときなど、いつもと違う場合を書きます。', async (s) => { await s.look(area(2), 1.6); await s.fill(area(2), '数が合わないときは、購買部が仕入先に連絡する', 55) }],
        ['「暗黙知メモ」は、担当者の頭の中にある、コツや決まりごとの欄です。', async (s) => { await s.ring(area(3)) }],
        ['本人は当たり前だと思っているので、一緒に作業を見ながら聞きます。', async (s) => { await s.fill(area(3), '粉ものは、袋の角の破れを先に見る', 80) }],
        ['この画面は、「保存」を押すまで残りません。書き終えたら押しましょう。', async (s) => { await s.look(null); await s.click(dialogButton('保存'), { ms: 800 }); await s.settle(200); await s.ring(cell(CHECK, 5, 'span')) }],
      ],
    },
    {
      title: '受け渡す情報を確かめる',
      video: [
        ['続いて、受け渡す情報です。', go('/business-definition')],
        ['「INPUT」は受け取る情報、「OUTPUT」は渡す情報のことです。', async (s) => { await s.ring(head('INPUT')); await pause(2200)(s); await s.ring(head('OUTPUT')) }],
        ['色の付いた文字は、業務フローの作業に付けた情報を、集めたものです。', async (s) => { await s.look(cell(1, 5), 1.7); await s.ring(cell(1, 4, 'div > div')); await pause(2200)(s); await s.ring(cell(1, 6, 'div > div')) }],
        ['灰色の小さな文字は、「編集」の画面で書き足した、補足のメモです。', async (s) => { await s.ring(cell(1, 4, 'p')) }],
        ['色の付いた文字は、この表では直せません。直すときは、図の側で直します。', async (s) => { await s.look(null); await s.ring(l('業務フローへ', { nth: 0 })) }],
        ['左の「業務フローへ」を押すと、その図に移ります。', async (s) => { await s.click(l('業務フローへ', { nth: 0 }), { ms: 500 }); await s.settle(400) }],
        ['作業を選び、受け取る情報と渡す情報に印を付けて、保存します。', async (s) => { await s.click(node('在庫数を目視確認'), { ms: 500 }); await s.look(t('在庫データ', { tag: 'main label', nth: 0 }), 1.6); await s.ring(t('在庫データ', { tag: 'main label', nth: 0 })) }],
        ['図と表が食い違わないように、情報は図の側だけで管理しています。', async (s) => { await s.trace([node('受注見込みを連絡'), node('在庫数を目視確認')], { ms: 600, stay: 350 }) }],
      ],
    },
    {
      title: '並べ替えと、資料の添付',
      video: [
        ['細かい使い方を、もう2つ紹介します。', go('/business-definition')],
        ['見出しの「担当」を押すと、担当の名前の順に並びます。', async (s) => { await s.click(sorter('担当'), { ms: 900 }) }],
        ['同じ人に仕事が集まっていないか、確かめやすくなります。', async (s) => { await s.look(cell(2, 3), 1.5); await s.trace([cell(1, 3), cell(2, 3)], { ms: 500, stay: 350 }) }],
        ['もう一度押すと、逆の順になります。今度は「倉庫」が、いちばん上です。', async (s) => { await s.look(null); await s.click(sorter('担当'), { ms: 500 }); await pause(900)(s); await s.ring(cell(1, 3)) }],
        ['続けてもう一度押せば、元の並びに戻ります。', async (s) => { await s.ring(null); await s.click(sorter('担当'), { ms: 450 }) }],
        ['「編集」のいちばん下には、写真や資料を付けられます。', async (s) => { await s.click(cell(1, 5, 'button'), { ms: 600 }); await s.settle(200); await s.ring(t('写真・スクショ・PDFを', { nth: 0 })) }],
        ['帳票の写真を付けておくと、文章だけより伝わりやすくなります。', async (s) => { await s.look(t('写真・スクショ・PDFを', { nth: 0 }), 1.6); await s.ring(t('写真・スクショ・PDFを', { nth: 0 })) }],
        ['添付は、選んだ時点で保存されます。「キャンセル」を押しても残ります。', async (s) => { await s.look(null); await pause(900)(s); await s.click(dialogButton('キャンセル'), { ms: 700 }) }],
      ],
    },
    {
      title: 'うまく書くコツ',
      video: [
        ['最後に、うまく書くコツを3つ紹介します。', null],
        ['1つめは、目的から書くこと。目的が決まると、要らない手順に気づけます。', async (s) => { await tips(0)(s); await tips(1)(s) }],
        ['2つめは、1行に1つの動作だけを書くこと。長い手順は、2行に分けます。', tips(2)],
        ['3つめは、「困ったときは、どうしますか」と聞いて、例外を残すことです。', tips(3)],
        ['業務定義シートの説明は、以上です。空いた欄を1つ、埋めてみてください。', async (s) => { await s.hideBoard(); await s.ring(cell(3, 2)) }],
      ],
    },
  ],
}
