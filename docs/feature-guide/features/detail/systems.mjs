import { c, go, l, pause, ring, t } from '../dsl.mjs'

/** 行の左端の印。上から 0:基幹システム 1:未来ERP。「会計システム」を足すと 1 に入る。 */
const mark = (nth) => c('main ul > li > div > svg', { nth })
/** 印のすぐ右にある名前を順に指す。 */
const names = (list, { ms = 700, stay = 600 } = {}) => async (s) => { for (const nth of list) { await s.point(mark(nth), { dx: 4.5, ms }); await pause(stay)(s) } }
/** 一覧の左側を拡大する。 */
const zoom = (s, nth, scale, down = 0) => s.look(mark(nth), scale, { at: [(800 / scale - 28) / 16, down] })
const kind = (nth) => c('main select', { nth })
const add = t('追加', { exact: true, tag: 'main button' })

export default {
  purpose: '業務で使うシステムを、新しく作る側と、つなぐ相手に分けて登録します。登録のしかたと、ほかの画面での使われ方を説明します。',
  chapters: [
    {
      title: 'システムの画面でできること',
      video: [
        ['システムの使い方を、くわしく説明します。', go('/systems')],
        ['業務で使っているシステムと、これから入れるシステムを、登録する画面です。', async (s) => { await zoom(s, 0, 1.6, 5); await names([0, 1])(s) }],
        ['1つめは、いま販売と在庫を管理している、基幹システムです。', async (s) => { await names([0])(s); await s.point(mark(0), { dx: 12, dy: 2.6, ms: 900 }) }],
        ['2つめは、これから入れる、発注と需要予測のシステムです。', async (s) => { await names([1])(s); await s.point(mark(1), { dx: 12, dy: 2.6, ms: 900 }) }],
        ['名前をそろえておくと、同じシステムを別々の名前で呼ぶことが減ります。', names([0, 1], { ms: 900, stay: 900 })],
      ],
    },
    {
      title: '2つの種別',
      video: [
        ['システムは、2つの種別に分けて登録します。', async (s, ctx) => { await s.open(ctx.base) }],
        ['左のメニューから「システム」を開きます。', async (s) => { await s.menu('システム') }],
        ['「対象システム」は、今回新しく作る、または入れ替えるものです。', async (s) => { await s.point(kind(2), { ms: 800 }); await s.ring(kind(2)) }],
        ['「周辺システム」は、そのまま使い続けて、データをやり取りする相手です。', async (s) => { await s.point(kind(1), { ms: 800 }); await s.ring(kind(1)) }],
        ['分けておくと、どこまでが今回の仕事なのかを、関係者と確かめやすくなります。', async (s) => { await s.trace([kind(1), kind(2)], { ms: 900, stay: 900 }) }],
        ['対象システムに出る「導入」の数字は、実際に使い始めた人の数です。', async (s) => { await s.look(t('導入 0/6 人', { nth: 0 }), 1.8, { at: [0.5, -1] }); await s.ring(t('導入 0/6 人', { nth: 0 })) }],
        ['いまは、関係者6人のうち、使い始めた人がまだいない、と読みます。', async (s) => { await s.point(t('導入 0/6 人', { nth: 0 }), { ms: 900 }) }],
      ],
    },
    {
      title: '新しく登録する',
      video: [
        ['例として、支払いに使う「会計システム」を足してみます。', async (s, ctx) => { await s.open(`${ctx.base}/systems`); await s.settle(300) }],
        ['今回は入れ替えないので、種別は「周辺システム」にします。', async (s) => { await pause(900)(s); await s.choose(kind(0), '周辺システム'); await s.ring(kind(0)) }],
        ['名前を入れて、「追加」を押します。', async (s) => { await s.fill(l('システム名'), '会計システム', 60); await s.click(add, { ms: 400 }); await s.settle(100) }],
        ['説明の欄には、役割と、受け取るデータを書いておきます。', async (s) => { await s.click(l('説明（任意）', { nth: 1 }), { dx: 0.1, ms: 800 }); await s.type('仕入先への支払いを管理する。検収の結果を受け取る', 100) }],
        ['保存のボタンはありません。欄の外を押すと、保存されます。', async (s) => { await pause(900)(s); await s.away(); await s.settle(200) }],
        ['右の欄では、どの業務で使うかを選びます。ここでは「調達」です。', async (s) => { await s.click(t('領域を選択', { exact: true, tag: 'main button' }), { ms: 700 }); await pause(700)(s); await s.click(t('調達', { exact: true, tag: 'main span', nth: 0 }), { ms: 700 }); await s.settle(100) }],
        ['種別と領域は、選んだときに保存されます。後から選び直すこともできます。', async (s) => { await s.trace([kind(2), t('調達', { exact: true, tag: 'main button' })], { ms: 700, stay: 500 }) }],
      ],
    },
    {
      title: 'ほかの画面での使われ方',
      video: [
        ['登録したシステムは、ほかの画面で選べるようになります。', go('/roles')],
        ['「ロール」は、業務を受け持つ担当の一覧です。', async (s) => { await s.trace([t('購買部', { exact: true, nth: 0 }), t('基幹システム', { exact: true, nth: 0 })], { ms: 700, stay: 600 }) }],
        ['システムが受け持つ仕事には、ここで登録したシステムをつなぎます。', async (s) => { await s.look(t('（周辺システム）', { nth: 0 }), 1.8, { at: [3.4, -1] }); await s.ring(t('（周辺システム）', { nth: 0 })) }],
        ['「導入状況」では、新しいシステムを誰がどこまで使えているかを記録します。', async (s, ctx) => { await s.look(null); await s.open(`${ctx.base}/stakeholder-management?tab=adoption`) }],
        ['先ほどの「導入」の数字は、ここで選んだ段階から数えています。', async (s) => { await s.choose(c('main select', { nth: 0 }), '未来ERP'); await s.settle(200); await s.trace([t('本稼働', { exact: true, nth: 0 }), t('定着', { exact: true, nth: 0 })], { ms: 700, stay: 500 }) }],
      ],
    },
    {
      title: '気をつけること',
      video: [
        ['最後に、気をつけることを2つお話しします。', go('/systems')],
        ['1つめは、似た名前を増やさないことです。足す前に、一覧を確かめます。', names([0, 1, 2], { ms: 700, stay: 700 })],
        ['2つめは、消すときです。つないでいたロールから、システムの名前が外れます。', async (s) => { await s.point(l('削除', { nth: 0, within: 'main' }), { ms: 900 }); await s.ring(l('削除', { nth: 0, within: 'main' })) }],
        ['ロールのほうは消えずに残るので、後から別のシステムをつなげます。', names([0, 1], { ms: 900 })],
        ['消す前に、どこかで使っていないかを確かめてください。', ring(l('削除', { nth: 0, within: 'main' }))],
        ['システムの説明は、以上です。まず、いま使っているものを並べてみてください。', names([0, 1, 2], { ms: 600 })],
      ],
    },
  ],
}
