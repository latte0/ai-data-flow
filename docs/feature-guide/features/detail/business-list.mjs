import { c, go, l, pause, points, t } from '../dsl.mjs'

const uses = points('業務一覧を使う場面', ['受け持ちの決まっていない業務を見つける', '次に手を付ける業務を、話し合って決める'])

/** 表のます目。column は左から何列目か（2=担当者、3=業務フロー名、4=対応TOBE、5=GAP）。 */
const cell = (row, column, inside = '') => c(`main tbody tr:nth-child(${row}) td:nth-child(${column}) ${inside}`.trim())
const row = (number) => c(`main tbody tr:nth-child(${number})`)
const head = (text) => t(text, { exact: true, tag: 'main th' })
/** 並べ替えるときに押す所（見出しの文字の部分だけがボタンになっている）。 */
const sorter = (text) => t(text, { exact: true, tag: 'main th button' })
/** 並べ替える前の行の順番（新しく作った業務ほど上に出る）。 */
const STOCK = 1 // 棚卸し業務
const CHECK = 2 // 検収業務
const ORDER = 3 // 発注業務
const openList = go('/business-list')

/** 案件のトップを開く。左のメニューは、会議や業務フローの名前が後から出て下へずれるので、出そろうまで待つ。 */
const home = async (s, ctx) => {
  await s.open(ctx.base)
  for (const text of ['発注DX週次定例', '調達']) await s.has(t(text, { tag: 'aside span, aside a, aside button, nav span, nav a, nav button' }), 3000)
}

export default {
  purpose: '今の業務ごとに、担当者、目指す姿の図、課題を横に並べた表です。受け持ちの抜けや、次に直す業務を見つけられます。',
  // 業務が1つだけだと比べられないので、担当者や目指す姿の図がまだない業務を2つ足す
  prepare: async (ctx) => {
    const areas = await ctx.get(`/projects/${ctx.id}/sub-projects`)
    const people = await ctx.get(`/projects/${ctx.id}/stakeholders`)
    const gaps = await ctx.get(`/projects/${ctx.id}/gap-items`)
    const add = async (name, area, description) => ctx.post('/business-flows', { projectId: ctx.id, name, kind: 'ASIS', description, subProjectId: areas.find((item) => item.name === area)?.id })
    const assign = (flowId, name) => ctx.put(`/business-flows/${flowId}/stakeholders`, { stakeholderIds: [people.find((item) => item.name === name).id] })
    const check = await add('検収業務（現状）', '検収', '荷物の到着から在庫の登録まで')
    const stock = await add('棚卸し業務（現状）', '在庫', '月末に在庫の数を数えて、台帳に合わせる')
    await assign(ctx.asis, '田中 誠')
    await assign(stock.id, '佐藤 美咲')
    for (const [text, flow] of [['照合に1日30分', check], ['月末しか正確な在庫', stock]]) {
      await ctx.put(`/gap-items/${gaps.find((item) => item.gapDescription?.startsWith(text)).id}`, { asisFlowId: flow.id })
    }
  },
  chapters: [
    {
      title: '業務一覧でできること',
      video: [
        ['業務一覧の使い方を、くわしく説明します。', home],
        ['左のメニューから「業務一覧」を開きます。', async (s) => { await s.menu('業務一覧') }],
        ['今の業務を、1行に1つずつ並べた表です。', async (s) => { await s.trace([row(1), row(2), row(3)], { ms: 500, stay: 300 }) }],
        ['担当者と、目指す姿の図と、課題を、横に並べて見渡せます。', async (s) => { await s.trace([head('担当者'), head('対応TOBE'), head('GAP')], { ms: 700, stay: 500 }) }],
        ['使う場面は、主に2つです。', uses(0)],
        ['1つめは、受け持ちの決まっていない業務を、見つけるときです。', uses(1)],
        ['2つめは、次に手を付ける業務を、話し合って決めるときです。', uses(2)],
      ],
    },
    {
      title: '表の読み方',
      video: [
        ['表の読み方から見ていきましょう。', openList],
        ['左の「担当者」は、その業務に責任を持つ人です。', async (s) => { await s.look(cell(2, 2), 1.7, { at: [0.8, 0.5] }); await s.ring(cell(ORDER, 2)) }],
        ['同じ人の名前がたくさん並ぶなら、仕事が集まりすぎているかもしれません。', async (s) => { await s.trace([cell(STOCK, 2, '> div'), cell(ORDER, 2, '> div')], { ms: 900, stay: 700 }) }],
        ['「未割当」と出ている業務は、まだ誰も決まっていません。', async (s) => { await s.ring(cell(CHECK, 2)) }],
        ['業務の名前を押すと、その業務フローの図が開きます。', async (s) => { await s.ring(cell(ORDER, 3, 'a')) }],
        ['「対応TOBE」は、目指す姿の図です。横線だけなら、まだつながっていません。', async (s) => { await s.look(cell(2, 4), 1.7); await s.ring(cell(ORDER, 4, 'ul')); await pause(2200)(s); await s.ring(cell(CHECK, 4, 'span')) }],
        ['図をつなぐ操作は、「ASIS管理」の画面でします。', async (s) => { await s.look(null); await s.ring(t('ASIS管理', { exact: true, tag: 'aside a, aside button, nav a, nav button' })) }],
        ['右の「GAP」は、今と目指す姿の差、つまり課題です。', async (s) => { await s.look(cell(ORDER, 5), 1.6); await s.ring(cell(ORDER, 5, 'li')) }],
        ['「GAP」の画面で、どの業務の課題かを選んだものだけが、ここに出ます。', async (s) => { await s.ring(cell(ORDER, 5)) }],
      ],
    },
    {
      title: '担当者を決める',
      video: [
        ['では、検収の業務に、担当者を付けてみましょう。', openList],
        ['「選択」を押すと、プロジェクトの関係者が並びます。', async (s) => { await s.click(cell(CHECK, 2, 'button'), { ms: 900 }); await s.look(t('佐藤 美咲', { tag: 'body > div label' }), 1.8, { at: [1, 0.5] }) }],
        ['仕事の中身を、よく知っている人に印を付けます。', async (s) => { await pause(900)(s); await s.click(t('佐藤 美咲', { tag: 'body > div label' }), { ms: 700 }) }],
        ['押すと、すぐに保存されます。保存のボタンはありません。', async (s) => { await pause(1500)(s); await s.look(null); await s.click(c('body > button[aria-label="閉じる"]'), { dx: 0.6, dy: 0.8, ms: 500 }); await s.ring(cell(CHECK, 2, '> div')) }],
        ['何人か選べますが、最初に聞く相手が分かるように、絞っておきます。', async (s) => { await s.trace([cell(CHECK, 2, '> div'), cell(STOCK, 2, '> div')], { ms: 900, stay: 700 }) }],
        ['間違えたときは、名前の横の印で外せます。', async (s) => { await s.look(cell(CHECK, 2), 1.7); await s.ring(cell(CHECK, 2, 'button[aria-label="外す"]')) }],
        ['名前がない人は、「ステークホルダーマネジメント」で先に登録します。', async (s) => { await s.look(null); await s.ring(t('ステークホルダーマネジメント', { exact: true, tag: 'aside a, aside button, nav a, nav button' })) }],
      ],
    },
    {
      title: '並べ替えて、次の一手を決める',
      video: [
        ['ここからは、並べ替えの使い道です。', openList],
        ['見出しの「GAP」を2回押すと、課題の多い順に並びます。', async (s) => { await s.click(sorter('GAP'), { ms: 800 }); await pause(700)(s); await s.click(sorter('GAP'), { ms: 200 }) }],
        ['いちばん上の業務から相談を始めると、話を進めやすくなります。', async (s) => { await s.ring(cell(1, 3)) }],
        ['数だけで決めず、赤い印の、優先度の高い課題があるかも見てください。', async (s) => { await s.look(cell(1, 5), 1.6); await s.ring(cell(1, 5, 'li > span')) }],
        ['件数が少なくても、毎日起きている困りごとなら、先に直す価値があります。', pause(3500)],
        ['くわしい中身は、「GAP一覧へ」を押すと確かめられます。', async (s) => { await s.ring(t('GAP一覧へ', { nth: 0 })) }],
        ['「対応TOBE」を1回押すと、目指す姿がない業務が、上に集まります。', async (s) => { await s.look(null); await s.click(sorter('対応TOBE'), { ms: 900 }); await pause(500)(s); await s.trace([cell(1, 4), cell(2, 4)], { ms: 500, stay: 400 }) }],
        ['その業務は、まだ直し方が決まっていない、ということです。', async (s) => { await s.ring(cell(1, 3)) }],
        ['業務一覧の説明は、以上です。まずは「未割当」の業務を、1つ減らしてみてください。', async (s) => { await s.ring(head('担当者')) }],
      ],
    },
  ],
}
