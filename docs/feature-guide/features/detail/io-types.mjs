import { c, go, l, pause, ring, t } from '../dsl.mjs'

/** 分類の印。上から 0:発注書 1:在庫データ 2:納品書 3:需要予測 …。「検品記録」を足すと 1 に入る。 */
const badge = (nth) => c('main ul > li > div > span', { nth })
/** 印のすぐ右にある名前を順に指す。 */
const names = (list, { ms = 700, stay = 600 } = {}) => async (s) => { for (const nth of list) { await s.point(badge(nth), { dx: 1.9, ms }); await pause(stay)(s) } }
/** 一覧の左側を拡大する。down は、印から何行ぶん下を中央にするか。 */
const zoom = (s, nth, scale, down = 0) => s.look(badge(nth), scale, { at: [(800 / scale - 60) / 36, down] })
const add = t('追加', { exact: true, tag: 'main button' })
const kind = c('main select', { nth: 0 })
const domain = (nth) => t('領域を選択', { exact: true, tag: 'main button', nth })

export default {
  purpose: '仕事で受け取る物と、渡す物に、決まった名前を付けて登録します。登録のしかたと、実物の付け方を説明します。',
  chapters: [
    {
      title: 'INPUT/OUTPUTでできること',
      video: [
        ['INPUT/OUTPUTの使い方を、くわしく説明します。', go('/io-types')],
        ['INPUTは、仕事に使う物。OUTPUTは、仕事からできる物のことです。', async (s) => { await zoom(s, 0, 1.5, 9); await names([1, 0])(s) }],
        ['たとえば発注の仕事では、在庫データを見て、発注書を作ります。', async (s) => { await s.point(badge(1), { dx: 1.9, ms: 900 }); await pause(1500)(s); await s.point(badge(0), { dx: 1.9, ms: 900 }) }],
        ['この画面では、そうした書類やデータに、決まった名前を付けておきます。', names([0, 1, 2], { ms: 600 })],
        ['名前がそろっていると、同じ書類を別の名前で呼ぶ、行き違いを減らせます。', names([3, 4], { ms: 700, stay: 800 })],
      ],
    },
    {
      title: '一覧の読み方',
      video: [
        ['一覧の読み方を見ていきましょう。', async (s, ctx) => { await s.open(ctx.base) }],
        ['左のメニューから「INPUT/OUTPUT」を開きます。', async (s) => { await s.menu('INPUT/OUTPUT') }],
        ['名前の左の色が付いた印は、分類です。', async (s) => { await zoom(s, 0, 1.9, 7); await s.ring(badge(0)) }],
        ['「帳票」は書類、「情報」はデータや知らせ、「物体」は品物を表します。', async (s) => { await s.ring(badge(0)); await pause(1500)(s); await s.ring(badge(1)) }],
        ['名前の下には、どこから来て、何に使う物かを書いておきます。', async (s) => { await s.point(badge(0), { dx: 5, dy: 2.4, ms: 800 }); await pause(700)(s); await s.point(badge(1), { dx: 5, dy: 2.4, ms: 800 }) }],
        ['右の欄は、どの業務で使う物かを表す「領域」です。', async (s) => { await s.look(null); await s.ring(t('調達 / 発注', { tag: 'main button', nth: 0 })) }],
      ],
    },
    {
      title: '新しく登録する',
      video: [
        ['倉庫で使っている「検品記録」を、登録してみます。', async (s, ctx) => { await s.open(`${ctx.base}/io-types`); await s.settle(300) }],
        ['足す前に、同じ書類が別の名前で載っていないかを見ておきます。', names([0, 2, 5], { ms: 700, stay: 500 })],
        ['書類なので、分類は「帳票」を選びます。', async (s) => { await s.choose(kind, '帳票'); await s.ring(kind) }],
        ['名前を入れて、「追加」を押します。', async (s) => { await s.fill(l('INPUT/OUTPUT 名'), '検品記録', 130); await s.click(add, { ms: 600 }); await s.settle(100) }],
        ['足した行に、説明も書いておきましょう。', async (s) => { await s.click(l('説明（任意）', { nth: 1 }), { dx: 0.1, ms: 800 }) }],
        ['「届いた品物の数と状態を、倉庫の担当が書く用紙」と入れます。', async (s) => { await s.type('届いた品物の数と状態を、倉庫の担当が書く用紙', 110) }],
        ['欄の外を押すと、保存されます。', async (s) => { await s.click(c('main h2', { nth: 0 }), { ms: 600 }); await s.settle(100) }],
        ['領域は「検収」を選びます。こちらは、選んだときに保存されます。', async (s) => { await s.click(domain(0), { ms: 700 }); await pause(500)(s); await s.click(t('検収', { exact: true, tag: 'main span', nth: 0 }), { ms: 700 }); await s.settle(100) }],
      ],
    },
    {
      title: '実物を付ける',
      video: [
        ['書類の実物も、一緒に残せます。', null],
        ['行の左端の矢印を押すと、実物を入れる場所が開きます。', async (s) => { await s.click(l('具体データ', { nth: 1 }), { ms: 900 }); await s.settle(200) }],
        ['パソコンにある画像などは、この点線の枠の中に置きます。', async (s) => { await s.look(t('ドラッグ＆ドロップ', { nth: 0 }), 1.7); await s.ring(t('ドラッグ＆ドロップ', { nth: 0 })) }],
        ['枠を押して、ファイルを選ぶこともできます。', async (s) => { await s.point(t('ドラッグ＆ドロップ', { nth: 0 }), { ms: 900 }) }],
        ['共有フォルダにある書類は、リンクを貼ってつなげます。', async (s) => { await s.look(null); await s.fill(l('Google Drive等のURL'), 'https://drive.google.com/file/d/kenpin-kiroku', 18) }],
        ['名前は「検品記録の記入例」にして、「リンク追加」を押します。', async (s) => { await s.fill(l('表示名（任意）'), '検品記録の記入例', 110); await s.click(t('リンク追加', { tag: 'main button' }), { ms: 600 }); await s.settle(100) }],
        ['実物があると、何を書く書類なのかを、開発の人にもすぐ見せられます。', async (s) => { await zoom(s, 1, 1.8, 5); await s.point(badge(1), { dx: 2.4, dy: 5.7, ms: 900 }) }],
      ],
    },
    {
      title: 'ほかの画面での使い方',
      video: [
        ['登録した名前が、どこで使われるかを見てみましょう。', async (s, ctx) => { await s.open(`${ctx.base}/flows/${ctx.asis}`) }],
        ['業務フローでは、矢印の上に、受け渡す物の名前として出ます。', async (s) => { const chip = t('受注見込みリスト', { tag: '.react-flow__edgelabel-renderer div, .react-flow__edgelabel-renderer span' }); await s.look(chip, 2); await s.ring(chip) }],
        ['作業の設定では、受け取る物と渡す物を、登録した一覧から選びます。', async (s) => { await s.look(null); await s.click(t('発注量をExcelで算定', { tag: '.react-flow__node' }), { ms: 700 }); await s.settle(100); await s.ring(t('在庫データ', { nth: 0, tag: 'main label' })) }],
        ['先ほど登録した「検品記録」も、ここに並んでいます。', ring(t('検品記録', { nth: 0, tag: 'main label' }))],
        ['登録を消すと、付けた実物も一緒に消えるので、気をつけてください。', async (s, ctx) => { await s.open(`${ctx.base}/io-types`); await s.ring(l('削除', { nth: 0, within: 'main' })) }],
        ['呼び方を変えたいだけなら、消さずに、名前を書き直します。', async (s) => { await names([0], { ms: 900 })(s) }],
        ['INPUT/OUTPUTの説明は、以上です。よく使う書類から登録してみてください。', async (s) => { await names([1, 2, 3], { ms: 600 })(s) }],
      ],
    },
  ],
}
