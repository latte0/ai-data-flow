import { c, dialog, dialogButton, go, l, pause, points, ring, t } from '../dsl.mjs'

/** 画面を開き、一覧の中身が出るまで待つ（読み込みの途中で操作を始めない）。 */
const ready = (s) => s.find(c('main [role=tabpanel] tbody tr:nth-child(2)'), { timeout: 15000 })
const start = (path) => async (s, ctx) => { await go(path)(s, ctx); await ready(s); await s.settle(200) }

const tab = (text) => t(text, { tag: 'main [role=tab]' })
const table = 'main [role=tabpanel] tbody'
const row = (name) => t(name, { tag: `${table} tr` })
/** 上から nth 行目の、col 列目。 */
const cell = (nth, col) => c(`${table} tr:nth-child(${nth}) td:nth-child(${col})`)
const icon = (nth, title) => c(`${table} tr:nth-child(${nth}) button[title="${title}"]`)
const head = (text) => t(text, { exact: true, tag: 'main thead th, main thead button' })

/** 枠で場所を示してから、枠を消して押す。 */
const push = (target, wait) => async (s) => { await s.ring(target); await pause(wait)(s); await s.ring(null); await s.click(target, { ms: 400 }); await s.settle(300) }

const uses = points('ナレッジ一覧編集を使う場面', ['言葉の名前や説明が、間違っているとき', '同じ意味の言葉が、2つに分かれているとき'])

export default {
  purpose: 'AIが資料から取り出した言葉や関係を、表で見直して直します。名前の直し方と、分かれた言葉のまとめ方を説明します。',
  // 表記ゆれの例として「仕入れ先」を足す（資料から取り出したときに、2つに分かれた状態）。
  prepare: async (ctx) => {
    const path = `/projects/${ctx.id}/feature-sections/knowledge`
    const { rows } = await ctx.get(`${path}/export`)
    const base = rows.knowledgeNode.find((item) => item.label === '仕入先')
    const user = rows.knowledgeNode.find((item) => item.label === '購買部')
    const document = rows.knowledgeDocument.find((item) => item.title.startsWith('購買部ヒアリング'))
    const id = `${ctx.id}-n13`
    await ctx.post(`${path}/import`, {
      mode: 'replace',
      rows: {
        ...rows,
        knowledgeNode: [...rows.knowledgeNode.map((item) => ({ ...item, color: null })), { ...base, id, color: null, label: '仕入れ先', normalizedLabel: '仕入れ先', description: '発注書を送る相手の会社', mentionCount: 1 }],
        knowledgeMention: [...rows.knowledgeMention, { ...rows.knowledgeMention[0], id: `${id}-m`, documentId: document.id, nodeId: id }],
        knowledgeRelation: [...rows.knowledgeRelation, { ...rows.knowledgeRelation[0], id: `${id}-r`, fromNodeId: user.id, toNodeId: id, label: '発注する', sourceDocumentId: document.id }],
      },
    })
  },
  chapters: [
    {
      title: 'ナレッジ一覧編集でできること',
      video: [
        ['ナレッジ一覧編集の使い方を、くわしく説明します。', start('/knowledge/list')],
        ['資料を取り込むと、AIが大事な言葉と、そのつながりを取り出します。', async (s) => { await s.trace([row('購買部'), row('有効在庫'), row('発注業務')], { ms: 400, stay: 500 }) }],
        ['ここは、その結果を表で見直して、間違いを直す画面です。', ring(t('ナレッジ 一覧編集', { tag: 'main h1' }))],
        ['使う場面は、2つあります。', uses(0)],
        ['1つめは、言葉の名前や説明が、間違っているときです。', uses(1)],
        ['2つめは、同じ意味の言葉が、2つに分かれているときです。', uses(2)],
      ],
    },
    {
      title: '表の見方',
      video: [
        ['まず、表の見方です。', go('')],
        ['左のメニューの「ナレッジ」にある、「ナレッジ一覧編集」を開きます。', async (s) => { await s.menu('ナレッジ一覧編集'); await ready(s) }],
        ['表は3つです。「ノード」は、取り出した言葉のことです。', async (s) => { await s.trace([tab('ノード'), tab('文書'), tab('関係')], { ms: 500, stay: 300 }); await s.ring(tab('ノード')) }],
        ['「種別」の「タグ」は話題、「実体」は人や部署、用語などです。', async (s) => { await s.look(head('種別'), 1.7); await s.trace([cell(1, 2), cell(1, 3)], { ms: 400, stay: 600 }) }],
        ['「言及数」は、その言葉が出てきた資料の数です。', async (s) => { await s.ring(head('言及数')) }],
        ['見出しを押すと並べ替わります。はじめは、多い順です。', async (s) => { await s.click(head('言及数'), { ms: 300 }); await pause(900)(s); await s.click(head('言及数'), { ms: 100 }) }],
        ['多くの資料に出る言葉は、目にする人も多いので、先に見直します。', async (s) => { await s.look(null); await s.trace([cell(1, 1), cell(2, 1)], { ms: 400, stay: 600 }) }],
      ],
    },
    {
      title: '名前と説明を直す',
      video: [
        ['次は、言葉の説明を直してみます。', start('/knowledge/list')],
        ['左の欄に「在庫」と入れて、探します。', async (s) => { await s.fill(l('ラベル検索'), '在庫', 250); await s.settle(300) }],
        ['探せるのは名前だけです。説明の中の言葉では、見つかりません。', async (s) => { await s.trace([cell(1, 1), cell(1, 5)], { ms: 500, stay: 800 }) }],
        ['右の鉛筆のボタンを押すと、直す画面が開きます。', push(icon(1, '編集'), 900)],
        ['いつの数かが分かるように、説明に言葉を足します。', async (s) => { await s.append(c('#node-desc'), '。前日の夜の時点', 90) }],
        ['ここで要らない言葉を削除すると、その言葉の関係も一緒に消えます。', async (s) => { await s.ring(dialogButton('削除')) }],
        ['「保存」を押すと、「ナレッジグラフ」の図にも同じ内容が出ます。', push(dialogButton('保存'), 1300)],
      ],
    },
    {
      title: '分かれた言葉を1つにまとめる',
      video: [
        ['続いて、同じ意味の言葉を、1つにまとめます。', start('/knowledge/list')],
        ['「仕入先」と「仕入れ先」が、別の言葉として並んでいます。', async (s) => { await s.fill(l('ラベル検索'), '仕入', 200); await s.settle(300); await s.trace([cell(1, 1), cell(2, 1)], { ms: 300, stay: 400 }) }],
        ['資料によって書き方が違うと、こうして分かれることがあります。', async (s) => { await s.ring(cell(1, 5)); await pause(1700)(s); await s.ring(cell(2, 5)) }],
        ['消すほうの「仕入れ先」で、「統合」のボタンを押します。', async (s) => { await push(icon(2, '統合'), 1300)(s) }],
        ['まとめる先に「仕入先」を選びます。', async (s) => { await s.fill(l('統合先を検索'), '仕入先', 130); await s.click(t('仕入先', { exact: true, tag: '[role=dialog] button span' }), { ms: 400 }) }],
        ['統合は、元に戻せません。残す言葉が合っているか、見直してください。', async (s) => { await s.ring(t('このノードは削除されます', { tag: '[role=dialog] p' })) }],
        ['「統合する」を押します。資料とのつながりも、引き継がれました。', async (s) => { await s.click(dialogButton('統合する'), { ms: 900 }); await s.settle(600); await s.ring(cell(2, 4)) }],
      ],
    },
    {
      title: '関係と文書を見直す',
      video: [
        ['最後に、残りの2つの表です。', start('/knowledge/list?tab=relations')],
        ['「関係」は、言葉どうしのつながりです。右端に、元の資料が出ます。', async (s) => { await s.trace([cell(1, 3), cell(1, 6)], { ms: 500, stay: 900 }) }],
        ['直せるのは、つながりの呼び名と種別です。相手の言葉は変えられません。', async (s) => { await s.click(icon(1, '編集'), { ms: 500 }); await s.settle(300); await s.ring(dialog) }],
        ['「文書」では、資料の題名と要約を直せます。題名を押すと、全文を読めます。', async (s) => { await s.press('Escape'); await s.settle(200); await s.click(tab('文書'), { ms: 600 }); await s.settle(300) }],
        ['文書を削除すると、言葉とのつながりも消えます。元には戻せません。', async (s) => { await s.click(icon(1, '編集'), { ms: 500 }); await s.settle(300); await s.ring(dialogButton('削除')) }],
        ['ナレッジ一覧編集の説明は、以上です。似た言葉が無いか、探してみてください。', async (s) => { await s.press('Escape'); await s.settle(200); await s.click(tab('ノード'), { ms: 600 }); await s.settle(200); await s.ring(l('ラベル検索')) }],
      ],
    },
  ],
}
