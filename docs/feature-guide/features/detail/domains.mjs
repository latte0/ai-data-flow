import { c, go, l, pause, points, ring, t } from '../dsl.mjs'

const uses = points('領域を使う場面', ['最初に、業務の全体を大きく分ける', '図やリスクを、業務ごとに絞り込んで見る', '誰がどの業務に関わるかを確かめる'])
const tips = points('分け方のコツ', ['仕事の流れに沿って分ける', '最初は大きく、必要な所だけ細かく', '同じ意味の領域を2つ作らない'])

/**
 * 一覧の行の左端の印。上から 0:調達 1:発注 2:検収 3:在庫 4:販売。「出荷」を足すと 3 に入る。
 * 名前の欄は横に長く、拡大中に探すと舞台ごと横へずれるので、小さい印を目印にして、その右を指す。
 */
const mark = (nth) => c('main ul > li > svg', { nth })
const NAME = 3
const names = (list, { ms = 700, stay = 450 } = {}) => async (s) => { for (const nth of list) { await s.point(mark(nth), { dx: NAME, ms }); await pause(stay)(s) } }
/** 一覧の左側を拡大する。down は、印から何行ぶん下を中央にするか。 */
const zoom = (s, nth, scale, down = 0) => s.look(mark(nth), scale, { at: [(800 / scale - 28) / 16, down] })
const chip = (text, nth = 0) => t(text, { tag: 'main ul a', nth })
const flow = (text) => t(text, { exact: true, tag: 'main ul a span' })
const trash = (nth) => l('削除', { nth, within: 'main' })
const domainName = l('領域名（例：受注')
const subName = l('サブ領域名')
/** 名前の欄を押して、書き換える。 */
const rename = async (s, nth, text, delay) => { await s.click(mark(nth), { dx: NAME, ms: 600 }); await s.frame.evaluate(() => document.activeElement?.select?.()); await s.type(text, delay) }

export default {
  purpose: '業務の大きな分け方「領域」を決める画面です。考え方から、作り方、ほかの画面での使われ方まで説明します。',
  chapters: [
    {
      title: '領域でできること',
      video: [
        ['領域の使い方を、くわしく説明します。', go('/domains')],
        ['領域は、業務の大きな分け方のことです。', async (s) => { await zoom(s, 0, 1.45, 11); await names([0])(s) }],
        ['この食品会社では、「調達」「在庫」「販売」の3つに分けています。', names([0, 3, 4])],
        ['ここで決めた分け方を、業務の図やリスクなど、ほかの画面でも使います。', async (s) => { await s.trace([flow('発注業務（あるべき）'), flow('発注業務（現状）')], { ms: 800, stay: 700 }) }],
        ['先に分け方を決めておくと、図が増えても、見たい業務をすぐに探せます。', async (s) => { await names([1, 2], { ms: 700, stay: 700 })(s) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、プロジェクトの最初に、業務の全体を大きく分けるときです。', uses(1)],
        ['2つめは、図やリスクを、業務ごとに絞り込んで見るときです。', uses(2)],
        ['3つめは、どの業務に誰が関わっているかを、確かめるときです。', uses(3)],
      ],
    },
    {
      title: '画面の読み方',
      video: [
        ['まず、画面の読み方から見ていきましょう。', async (s, ctx) => { await s.open(ctx.base) }],
        ['左のメニューの「共通マスタ」にある、「領域」を開きます。', async (s) => { await s.menu('領域') }],
        ['上の2段は、新しく追加するための欄です。', async (s) => { await s.trace([domainName, subName], { ms: 800, stay: 700 }) }],
        ['その下が、いまの一覧です。左の端にそろっているのが、領域です。', async (s) => { await names([0, 3, 4], { ms: 600 })(s) }],
        ['少し右に下がっているのは、その中を細かく分けた、サブ領域です。', async (s) => { await zoom(s, 1, 1.7, 3); await names([1, 2])(s) }],
        ['「調達」の中に、「発注」と「検収」の業務がある、と読みます。', names([0, 1, 2], { ms: 500 })],
        ['名前の下に並ぶ丸いラベルは、その業務に関わる人です。', async (s) => { await zoom(s, 0, 2.2, 6); await s.trace([chip('田中 誠'), chip('高橋 健')], { ms: 600 }) }],
        ['Aは責任を持つ人、Rは実際に手を動かす人です。', async (s) => { await s.ring(chip('田中 誠', 1)); await pause(2000)(s); await s.ring(chip('佐藤 美咲')) }],
        ['Cは相談する相手、Iは報告を受ける人を表します。', async (s) => { await s.ring(chip('高橋 健')); await pause(1900)(s); await s.ring(chip('渡辺 剛')) }],
        ['紫のラベルは、この業務を扱う会議です。', async (s) => { await s.point(chip('発注DX週次定例'), { ms: 600 }); await s.ring(chip('発注DX週次定例')) }],
        ['さらに下には、業務の図が並びます。名前を押すと、その図が開きます。', async (s) => { await s.trace([flow('発注業務（あるべき）'), flow('発注業務（現状）')], { ms: 800, stay: 800 }) }],
        ['業務ごとに、人と会議と図が、1か所で分かります。', async (s) => { await s.look(null); await names([0, 3], { ms: 500, stay: 400 })(s) }],
      ],
    },
    {
      title: '領域を追加する',
      video: [
        ['では、領域を1つ追加してみましょう。', async (s, ctx) => { await s.open(`${ctx.base}/domains`); await s.settle(400) }],
        ['「出荷」の業務も調べることになった、という場面です。', async (s) => { await s.point(domainName, { dx: 0.1 }) }],
        ['上の段に、「出荷」と入れます。', async (s) => { await s.fill(domainName, '出荷', 250) }],
        ['右の「領域を追加」を押すと、一覧に入ります。', async (s) => { await s.click(t('領域を追加', { exact: true, tag: 'main button' }), { ms: 700 }); await s.settle(300) }],
        ['「在庫」の上に、「出荷」が増えました。', async (s) => { await zoom(s, 3, 1.7, -4); await names([3], { stay: 900 })(s) }],
        ['名前は、会社でふだん使っている言葉にすると、誰にでも伝わります。', names([0, 3, 4], { ms: 600 })],
        ['最初は、大きく分けるだけで十分です。細かい分け方は、後から足せます。', async (s) => { await s.look(null); await s.point(subName, { dx: 0.1, ms: 900 }) }],
      ],
    },
    {
      title: 'サブ領域で細かく分ける',
      video: [
        ['1つの領域に業務がたくさんあるときは、サブ領域に分けます。', null],
        ['下の段の左の欄で、どの領域に入れるかを選びます。ここでは「出荷」です。', async (s) => { await pause(900)(s); await s.choose(l('親領域'), '出荷'); await s.ring(l('親領域')) }],
        ['名前に「配送手配」と入れて、「サブ領域を追加」を押します。', async (s) => { await s.fill(subName, '配送手配', 150); await s.click(t('サブ領域を追加', { tag: 'main button' }), { ms: 700 }); await s.settle(200) }],
        ['「出荷」の下に、少し右に下がって並びました。「出荷」の中の業務、という意味です。', async (s) => { await zoom(s, 3, 1.7, -4); await names([3, 4])(s) }],
        ['選んだ領域は、そのまま残ります。続けて「梱包」も足してみます。', async (s) => { await s.look(null); await s.ring(l('親領域')); await pause(700)(s); await s.ring(null); await s.fill(subName, '梱包', 200) }],
        ['ボタンの代わりに、エンターキーを押しても追加できます。', async (s) => { await pause(1200)(s); await s.press('Enter'); await s.settle(200); await names([5])(s) }],
        ['入れる場所は、この画面では後から変えられません。', async (s) => { await names([3, 4, 5], { ms: 500, stay: 300 })(s) }],
        ['どの領域に入れるのかを確かめてから、追加してください。', async (s) => { await s.point(l('親領域'), { ms: 700 }); await s.ring(l('親領域')) }],
      ],
    },
    {
      title: '名前を直す、消す',
      video: [
        ['次は、名前を直すときと、消すときの説明です。', null],
        ['直したい名前を押すと、その場で書き換えられます。', async (s) => { await zoom(s, 4, 1.7, -4); await s.click(mark(4), { dx: NAME, ms: 800 }) }],
        ['「配送手配」を、「配車と配送」に変えてみます。', async (s) => { await rename(s, 4, '配車と配送', 160) }],
        ['保存のボタンはありません。欄の外を押すと、保存されます。', async (s) => { await s.look(null); await pause(500)(s); await s.away(); await s.settle(200) }],
        ['書いている途中でやめたいときは、エスケープキーを押します。', async (s) => { await rename(s, 5, '箱詰め', 200); await pause(900)(s); await s.press('Escape') }],
        ['このように、元の名前に戻ります。', async (s) => { await names([5], { stay: 700 })(s) }],
        ['消すときは、行の右端にある、ごみ箱を押します。', async (s) => { await s.point(trash(3), { ms: 900 }); await s.ring(trash(3)) }],
        ['領域を消すと、その中のサブ領域も、一緒に消えます。', async (s) => { await names([4, 5], { ms: 700, stay: 400 })(s) }],
        ['業務の図は消えずに、「未分類」へ移ります。図の領域を選び直してください。', async (s) => { await s.trace([flow('発注業務（あるべき）'), flow('発注業務（現状）')], { ms: 800, stay: 1000 }) }],
        ['消した領域は、元に戻せません。確認の画面で、名前をよく見てから進めます。', async (s) => { await names([0], { ms: 700, stay: 900 })(s); await s.point(trash(0), { ms: 900 }) }],
      ],
    },
    {
      title: 'ほかの画面で使う',
      video: [
        ['作った領域が、ほかの画面でどう使われるかを見てみましょう。', go('/flows')],
        ['「業務フロー」では、左側に領域の一覧が出ます。', async (s) => { await s.trace([t('調達', { exact: true, nth: 0 }), t('在庫', { exact: true, nth: 0 })], { ms: 700, stay: 600 }) }],
        ['「発注」を押すと、発注の図だけに絞り込めます。', async (s) => { await s.click(t('発注', { exact: true, nth: 0 }), { ms: 800 }); await s.settle(300) }],
        ['図がどの領域に入るかは、図の下の欄で選びます。', async (s) => { await s.point(t('調達 / 発注', { tag: 'main button', nth: 0 }), { ms: 700 }); await s.ring(t('調達 / 発注', { tag: 'main button', nth: 0 })) }],
        ['新しい図を作るときも、同じ一覧の中から選びます。', ring(t('フロー作成', { tag: 'main button' }))],
        ['関わる人は、「ステークホルダーマネジメント」の画面で決めます。', async (s) => { await s.menu('ステークホルダーマネジメント') }],
        ['「担当領域」の列に、先ほどのAやRが並んでいます。', async (s) => { await s.look(t('担当領域（RACI）', { nth: 0 }), 1.6, { at: [0, 5] }); await s.ring(t('担当領域（RACI）', { nth: 0 })) }],
        ['「リスクマネジメント」でも、領域を選んで絞り込めます。', async (s) => { await s.look(null); await s.menu('リスクマネジメント') }],
        ['領域を先に決めておくと、どの画面でも、同じ分け方で探せます。', async (s) => { await s.look(t('領域（親を選ぶと配下も含む）', { nth: 0 }), 1.7, { at: [0.5, 2] }); await s.ring(t('すべて', { exact: true, tag: 'main button' })) }],
      ],
    },
    {
      title: '別のプロジェクトでも使う',
      video: [
        ['決めた分け方は、別のプロジェクトでも使えます。', go('/domains')],
        ['右上の「エクスポート」を押すと、領域の一覧がファイルに保存されます。', async (s) => { await s.point(t('エクスポート', { tag: 'main button' }), { ms: 800 }); await s.ring(t('エクスポート', { tag: 'main button' })) }],
        ['もう一方のプロジェクトで「インポート」を押し、そのファイルを選びます。', async (s) => { await s.point(t('インポート', { tag: 'main button' }), { ms: 800 }); await s.ring(t('インポート', { tag: 'main button' })) }],
        ['取り込み方は「追加」を選びます。「置換」だと、ファイルに無い領域は消えます。', async (s) => { await s.ring(t('インポート', { tag: 'main button' })); await names([0, 3], { ms: 700, stay: 600 })(s) }],
      ],
    },
    {
      title: '分け方のコツ',
      video: [
        ['最後に、分け方のコツを3つ紹介します。', go('/domains')],
        ['1つめは、仕事の流れに沿って分けることです。', async (s) => { await tips(0)(s); await tips(1)(s) }],
        ['部署の名前で分けると、組織が変わったときに合わなくなります。', null],
        ['2つめは、最初は大きく分けて、図が増えてきた所だけ細かくすることです。', tips(2)],
        ['3つめは、同じ意味の領域を2つ作らないことです。足す前に一覧を見ます。', tips(3)],
        ['領域の説明は、以上です。まず、いまの業務を大きく分けてみてください。', async (s) => { await s.hideBoard(); await names([0, 3, 6], { ms: 600 })(s) }],
      ],
    },
  ],
}
