import { c, go, l, pause, points, t } from '../dsl.mjs'

const uses = points('比較を使う場面', ['改善の案を、現場の人に説明する', '考え漏れがないかを、確かめる'])
const order = points('見比べる順番', ['なくなる作業', '担当が変わる作業', '人に残る作業'])

const node = (text) => t(text, { tag: '.react-flow__node' })
const pane = (nth) => c('.react-flow', { nth })
const fullscreen = c('main button[title="全画面表示"]')
/** 図を枠いっぱいに合わせる（全画面にしても、図の大きさは自動では変わらない）。 */
const fit = (nth) => c('.react-flow__controls-fitview', { nth })
const select = (nth) => c('main label select', { nth })

/** 案件のトップを開く。左のメニューは、会議や業務フローの名前が後から出て下へずれるので、出そろうまで待つ。 */
const home = async (s, ctx) => {
  await s.open(ctx.base)
  for (const text of ['発注DX週次定例', '調達']) await s.has(t(text, { tag: 'aside span, aside a, aside button, nav span, nav a, nav button' }), 3000)
}

export default {
  purpose: '今のやり方と、目指すやり方の業務フローを、上下に並べます。なくなる作業や、担当が変わる作業を見つけられます。',
  chapters: [
    {
      title: '比較でできること',
      video: [
        ['現状とあるべき姿の、比較画面の使い方を、くわしく説明します。', go('/asis')],
        ['「ASIS」は今のやり方、「TOBE」は目指すやり方のことです。', async (s) => { await s.trace([t('発注業務（現状）', { tag: 'main .group button' }), t('発注業務（あるべき）', { exact: true, tag: 'main .group span' })], { ms: 900, stay: 900 }) }],
        ['2つの業務フローを上下に並べて、変わる所を見比べる画面です。', async (s) => { await s.ring(t('比較', { exact: true, nth: 0 })) }],
        ['使う場面は、主に2つです。', uses(0)],
        ['1つめは、改善の案を、現場の人に説明するときです。', uses(1)],
        ['2つめは、考え漏れがないかを、確かめるときです。', uses(2)],
      ],
    },
    {
      title: '比較の画面を開く',
      video: [
        ['では、開いてみましょう。', home],
        ['左のメニューの「ASIS管理」から始めます。', async (s) => { await s.menu('ASIS管理') }],
        ['先に、今の図へ、対応するTOBEをつないでおきます。つなぐと「比較」が出ます。', async (s) => { await s.look(t('発注業務（現状）', { tag: 'main .group button' }), 1.8, { at: [0.5, 1.5] }); await s.ring(l('対応するTOBEを追加', { nth: 0 })); await pause(2200)(s); await s.ring(t('比較', { exact: true, nth: 0 })) }],
        ['カードにある「比較」を押します。', async (s) => { await s.look(null); await s.click(t('比較', { exact: true, nth: 0 }), { ms: 700 }); await s.settle(300) }],
        ['上が今の業務、下が目指す業務です。', async (s) => { await s.ring(t('ASIS', { exact: true, tag: 'main span', nth: 0 })); await pause(1300)(s); await s.ring(t('TOBE', { exact: true, tag: 'main span', nth: 0 })) }],
        ['右上の「全画面」を押すと、メニューが隠れて、広く使えます。', async (s) => { await s.ring(fullscreen); await pause(900)(s); await s.ring(null); await s.click(fullscreen, { ms: 500 }) }],
        ['左下の四角い印を押すと、図が枠いっぱいに広がります。', async (s) => { await s.click(fit(0), { ms: 700 }); await pause(500)(s); await s.click(fit(1), { ms: 500 }) }],
        ['その上のプラスとマイナスで、細かい所を大きくして見られます。', async (s) => { await s.ring(c('.react-flow__controls', { nth: 0 })) }],
      ],
    },
    {
      title: '違いの見つけ方',
      video: [
        ['ここからは、違いの見つけ方です。', async (s) => { await s.ring(null) }],
        ['作業の名前だけを追うと見落とすので、線のつながりも一緒に見ます。', async (s) => { await s.trace([node('受注見込みを連絡'), node('在庫数を目視確認'), node('上長承認')], { ms: 700, stay: 400 }) }],
        ['次の順番で見ていくと、話が散らかりにくくなります。', async (s) => { await order(3)(s) }],
        ['まず、なくなる作業です。今は、在庫の数を、人が見て書き写しています。', async (s) => { await s.hideBoard(); await s.look(node('在庫数を目視確認'), 2.2); await s.ring(node('在庫数を目視確認')) }],
        ['下の図には、この作業がありません。システムが、発注の案まで計算します。', async (s) => { await s.look(node('需要予測'), 2.2); await s.ring(node('需要予測')) }],
        ['次は、担当が変わる作業です。発注書は、今は購買部の人が送っています。', async (s) => { await s.look(node('発注書をFAX'), 2.2); await s.ring(node('発注書をFAX')) }],
        ['送った後の記録も、手で入力しています。', async (s) => { await s.look(node('発注実績を手入力'), 2.2); await s.ring(node('発注実績を手入力')) }],
        ['目指す姿では、システムが送って、記録も残します。送り忘れを防ぎやすくなります。', async (s) => { await s.look(node('発注データを'), 2.2); await s.ring(node('発注データを')) }],
        ['最後は、人に残る作業です。発注の案を確かめて、認める仕事は残ります。', async (s) => { await s.look(node('発注案を確認'), 2.2); await s.ring(node('発注案を確認')) }],
        ['なくなる仕事と残る仕事を分けて話すと、現場の不安に答えやすくなります。', async (s) => { await s.look(null); await s.trace([node('在庫数を目視確認'), node('発注案を確認')], { ms: 900, stay: 700 }) }],
      ],
    },
    {
      title: '組み合わせを変える、課題に残す',
      video: [
        ['続いて、比べる図を選ぶ手順です。', go('/flows/compare')],
        ['図がまだ決まっていないときは、上に、選ぶ欄が出ます。', async (s) => { await s.trace([select(0), select(1)], { ms: 700, stay: 500 }) }],
        ['「ASISフロー」を選ぶと、つないであるTOBEも、一緒に決まります。', async (s) => { await pause(700)(s); await s.choose(select(0), '発注業務（現状）'); await s.settle(400) }],
        ['まだつないでいなければ、「TOBEフロー」も、自分で選びます。', pause(3000)],
        ['この画面は、見るためのものです。直すときは、業務フローの画面を開きます。', async (s) => { await s.trace([pane(0), pane(1)], { ms: 900, stay: 500 }) }],
        ['見つけた違いは、「GAP」に登録します。差を埋めるための、課題になります。', async (s) => { await s.menu('GAP（課題）') }],
        ['課題にしておくと、担当と優先度を決めて、解決したかどうかを追えます。', async (s) => { await s.trace([c('main tbody tr', { nth: 0 }), c('main tbody tr', { nth: 1 })], { ms: 900, stay: 500 }) }],
        ['比較画面の説明は、以上です。まずは、なくなる作業を1つ探してみてください。', async (s) => { await s.ring(t('ASIS管理', { exact: true, tag: 'aside a, aside button, nav a, nav button' })) }],
      ],
    },
  ],
}
