import { c, l, ring, t } from './dsl.mjs'

const group = '現状把握'
const node = (text) => t(text, { tag: '.react-flow__node' })
export const openFlow = (key = 'asis') => async (s, ctx) => {
  await s.open(`${ctx.base}/flows/${ctx[key]}`)
  await s.settle(600)
}

const canvas = c('.excalidraw canvas.interactive')
const tool = (name) => c(`label:has([data-testid="toolbar-${name}"])`)
/** スライド用: 「受注見込み → 在庫確認 → 発注」の下書きを描く。 */
async function drawBoard(s) {
  await s.click(l('発注 にボードを作成'))
  await s.settle(1500)
  await s.fill(l('ボード名'), '発注の流れ（下書き）')
  await s.press('Enter')
  for (const [i, text] of ['受注見込み', '在庫を確認', '発注書を送る'].entries()) {
    const startBy = [i * 175, 60]
    await s.click(tool('rectangle'))
    await s.drag(canvas, { by: [120, 74] }, { fromAt: [0.1, 0.35], startBy })
    await s.press('Enter')
    await s.type(text)
    await s.press('Escape')
    if (i < 2) {
      await s.click(tool('arrow'))
      await s.drag(canvas, { by: [42, 0] }, { fromAt: [0.1, 0.35], startBy: [startBy[0] + 126, startBy[1] + 37] })
      await s.press('Escape')
    }
  }
  await s.press('Escape')
}

export default [
  {
    id: 'asis', group, name: 'ASIS管理', path: '/asis',
    purpose: '今の業務のやり方と、困っていることを1か所に集めます。',
    steps: [
      ['現状の業務フローを開く', 'カードを押すと、業務フローの図が開きます。', t('発注業務（現状）', { nth: 0 })],
      ['課題を確かめる', '未解決の課題が、優先度の高い順に並びます。', t('未解決', { nth: 0 })],
      ['データと現状メモを残す', '使っているデータと、図にしにくい現場の声を書いておきます。', t('データカタログ', { exact: true })],
    ],
    video: [
      ['現状の業務フローと、対応するあるべき姿が並びます。', ring(t('対応TOBE'))],
      ['右側には、未解決の課題が優先度の高い順に出ます。', ring(t('未解決', { nth: 0 }))],
      ['図にしにくいことは、現状メモに書きます。', async (s) => { await s.click(t('行を追加', { tag: 'main button' })); await s.settle(400) }],
    ],
  },
  {
    id: 'image-board', group, name: '業務イメージボード', path: '/image-board',
    purpose: '業務の流れを、図形や画像で自由に描くラフな下書きです。',
    slide: { before: async (s, ctx) => { await s.open(`${ctx.base}/image-board`); await drawBoard(s) } },
    steps: [
      ['ボードを作る', '領域の右にある＋を押します。', l('発注 にボードを作成')],
      ['自由に描く', '四角、矢印、文字、画像を置けます。', c('.App-toolbar', { nth: 0 })],
      ['固まったら業務フローにする', '担当と順番が決まったら、業務フローに描き直します。', null],
    ],
    video: [
      ['領域の右にある、＋を押します。', async (s) => { await s.click(l('発注 にボードを作成')); await s.settle(300) }],
      ['新しいボードが開きます。上で名前をつけます。', async (s) => { await s.settle(1200); await s.fill(l('ボード名'), '発注の流れ（下書き）'); await s.press('Enter') }],
      ['四角を選んで、置きたい場所でドラッグします。', async (s) => { await s.click(c('label:has([data-testid="toolbar-rectangle"])')); await s.drag(c('.excalidraw canvas.interactive'), { by: [180, 90] }, { fromAt: [0.32, 0.35] }) }],
      ['矢印や文字も、同じように置けます。', async (s) => { await s.click(c('label:has([data-testid="toolbar-arrow"])')); await s.drag(c('.excalidraw canvas.interactive'), { by: [150, 0] }, { fromAt: [0.32, 0.35], startBy: [200, 45] }) }],
    ],
  },
  {
    id: 'business-definition', group, name: '業務定義シート', path: '/business-definition',
    purpose: '業務ごとに、目的・担当・入力・手順・出力・頻度を1行で定義します。',
    steps: [
      ['目的と担当を書く', '欄を押して、その場で書き換えます。', c('main tbody input', { nth: 0 })],
      ['手順を直す', '「編集」を押すと、作業の順番を直せます。', t('編集', { exact: true, tag: 'main button', nth: 0 })],
      ['業務フローへ移る', '左端のリンクから、図に移れます。', t('業務フローへ', { nth: 0 })],
    ],
    video: [
      ['1つの業務が1行です。目的や担当は、その場で直せます。', async (s) => { await s.click(c('main tbody input', { nth: 0 })) }],
      ['手順は「編集」から直します。', async (s) => { await s.away(); await s.click(t('編集', { exact: true, tag: 'main button', nth: 0 })); await s.settle(500) }],
    ],
  },
  {
    id: 'business-list', group, name: '業務一覧', path: '/business-list',
    purpose: '業務ごとに、担当者・あるべき姿・課題を横に並べて見渡せます。',
    steps: [
      ['担当者を選ぶ', '業務に責任を持つ人を、関係者から選びます。', t('選択', { exact: true, tag: 'main button' })],
      ['あるべき姿を確かめる', '対応するTOBEがない業務は、ここで分かります。', t('対応TOBE', { nth: 0 })],
      ['課題を見る', '業務ごとの課題の数と、優先度が分かります。', t('GAP一覧へ')],
    ],
    video: [
      ['「選択」を押して、業務の担当者を選びます。', async (s) => { await s.click(t('選択', { exact: true, tag: 'main button' })); await s.settle(400) }],
      ['右には、対応するあるべき姿と、課題が並びます。', async (s) => { await s.press('Escape'); await s.settle(200); await s.ring(t('GAP一覧へ')) }],
    ],
  },
  {
    id: 'flows-1', group, name: '業務フロー', title: '業務フロー（1）図を作る', path: '/flows',
    purpose: '担当ごとの帯に作業を並べ、矢印でつないで、業務の流れを図にします。',
    slide: { before: openFlow() },
    steps: [
      ['作業を置く', '帯の中で右クリックして、作業や分岐を追加します。', node('在庫数を目視確認')],
      ['矢印でつなぐ', '作業の端の丸から、次の作業までドラッグします。', node('上長承認')],
      ['並びを整える', '「整形」を押すと、順番と担当に沿って並び直します。', t('整形', { exact: true, tag: 'main button' })],
    ],
    video: [
      ['「フロー作成」で、新しい業務フローを作れます。', ring(t('フロー作成', { tag: 'main button' }))],
      ['ここでは、作成済みの業務フローを開きます。', async (s) => { await s.click(t('発注業務（現状）', { nth: 0 })); await s.settle(1500) }],
      ['空いている場所を右クリックして、作業を追加します。', async (s) => { await s.click(node('倉庫'), { button: 'right', dx: 0.6 }); await s.settle(300); await s.click(t('処理ノード追加')); await s.settle(900) }],
      ['作業を押すと、右側に設定が開きます。', async (s) => { await s.click(node('新規処理')); await s.settle(400) }],
      ['名前を書いて、「保存」を押します。', async (s) => { await s.fill(l('例: 注文を受け付ける'), '仕入先からの返事を確認'); await s.click(t('保存', { exact: true, tag: 'main button' })); await s.settle(700) }],
      ['作業の端の丸から、次の作業まで線を引きます。', async (s) => { await s.click(t('閉じる', { exact: true, tag: 'main button' })).catch(() => {}); await s.connect(node('発注書をFAXで送信'), 'bottom', node('仕入先からの返事を確認'), 'top'); await s.settle(700) }],
    ],
  },
  {
    id: 'flows-2', group, name: '業務フロー', title: '業務フロー（2）整える・共有する', path: '/flows', slide: false,
    purpose: '図の並びを自動で整え、閲覧用のリンクや画像で共有します。',
    video: [
      ['業務フローを開きます。', async (s) => { await s.click(t('発注業務（現状）', { nth: 0 })); await s.settle(1500) }],
      ['「整形」を押すと、順番と担当に沿って並び直します。', async (s) => { await s.click(t('整形', { exact: true, tag: 'main button' })); await s.settle(1200) }],
      ['気に入らなければ、「元に戻す」で戻せます。', async (s) => { await s.click(l('元に戻す')); await s.settle(1200) }],
      ['「共有」で、見るだけのリンクを発行できます。', async (s) => { await s.click(t('共有', { exact: true, tag: 'main button' })); await s.settle(500) }],
      ['見られる人を、組織の中だけに絞ることもできます。', null],
    ],
  },
  {
    id: 'flows-3', group, name: '業務フロー', title: '業務フロー（3）画面と情報をつなぐ', path: '/flows', slide: false,
    purpose: '作業ごとに、使う画面と、扱う帳票や情報を結びつけます。',
    video: [
      ['業務フローを開いて、作業を押します。', async (s) => { await s.click(t('発注業務（あるべき）', { nth: 0 })); await s.settle(1500); await s.click(node('確認・承認')); await s.settle(500) }],
      ['「画面を紐づける」で、その作業で使う画面を選びます。', async (s) => { await s.click(t('画面を紐づける', { tag: 'button' })); await s.settle(500); await s.click(t('/inventory', { tag: 'main button' })); await s.settle(400) }],
      ['「保存」を押すと、図の作業に画面の名前が出ます。', async (s) => { await s.click(t('保存', { exact: true, tag: 'main button' })); await s.settle(700) }],
      ['「情報の地図」では、誰がどの情報を作り、使うかを表にします。', async (s) => { await s.click(t('情報の地図', { tag: 'main button' })); await s.settle(700); await s.ring(t('情報項目を追加', { tag: 'main button' })) }],
    ],
  },
  {
    id: 'flow-compare', group, name: '現状とあるべき姿の比較', menu: 'ASIS管理', path: '/flows/compare',
    purpose: '現状とあるべき姿の業務フローを並べて、変わる作業を確かめます。',
    slide: { before: async (s, ctx) => { await s.open(`${ctx.base}/flows/compare?asis=${ctx.asis}`); await s.settle(800) } },
    steps: [
      ['ASIS管理から開く', 'カードにある「比較」を押します。', null],
      ['2つの図を並べる', '上が現状、下があるべき姿です。対応する図が自動で選ばれます。', c('.react-flow', { nth: 0 })],
      ['違いを確かめる', 'なくなる作業、増える作業、担当の変化を見ます。', c('.react-flow', { nth: 1 })],
    ],
    video: [
      ['カードにある「比較」を押します。', async (s) => { await s.click(t('比較', { exact: true, nth: 0 })); await s.settle(1800) }],
      ['対応する2つの業務フローが、並んで開きます。', null],
    ],
  },
]
