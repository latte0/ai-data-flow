import { button, c, go, l, pause, points, t } from '../dsl.mjs'

/** 画面を開き、一覧の中身が出るまで待つ（読み込みの途中で操作を始めない）。 */
const ready = (s) => s.find(c('main tbody tr input'), { timeout: 15000 })
const start = (path) => async (s, ctx) => { await go(path)(s, ctx); await ready(s); await s.settle(200) }

/** 一覧のます。列は 2=種別 3=タイトル 4=カテゴリ 5=説明 6=領域 7=削除。 */
const cell = (nth, col, inner = '') => c(`main tbody tr:nth-child(${nth}) td:nth-child(${col}) ${inner}`)
const row = (nth) => c(`main tbody tr:nth-child(${nth})`)
const kind = (text) => t(text, { tag: 'main [role=tablist] button' })
const added = (col, inner) => c(`main tbody tr:has(input[value="発注書は7年間保管する"]) td:nth-child(${col}) ${inner}`)

const uses = points('制約条件を使う場面', ['新しい業務の形を考える前に、守ることを集める', '提案の内容が、条件に合うかを見直す'])
const tips = points('気をつけること', ['前提は、事実かどうかを後で確かめる', '取り込みの「置換」は、今の一覧を消す'])

export default {
  purpose: '守るべき条件と、成り立つと仮定する条件を、分けて残します。2つの違いと、書き方、見直し方を説明します。',
  chapters: [
    {
      title: '制約条件でできること',
      video: [
        ['制約条件の使い方を、くわしく説明します。', start('/constraints')],
        ['プロジェクトで守ることと、仮定していることを、一覧にする画面です。', async (s) => { await s.trace([cell(1, 3, 'input'), cell(4, 3, 'input')], { ms: 700, stay: 700 }) }],
        ['後から「それはできない」と分かると、案の作り直しになりがちです。', async (s) => { await s.ring(cell(2, 3, 'input')) }],
        ['先に書き出しておくと、手戻りを減らしやすくなります。', async (s) => { await s.trace([row(1), row(2), row(3)], { ms: 350, stay: 300 }) }],
        ['使う場面は、2つあります。', uses(0)],
        ['1つめは、新しい業務の形を考える前に、守ることを集めるときです。', uses(1)],
        ['2つめは、提案の内容が、条件に合うかを見直すときです。', uses(2)],
      ],
    },
    {
      title: '制約と前提条件の違い',
      video: [
        ['まず、2つの種別の違いです。', go('')],
        ['左のメニューの「共通マスタ」から、「制約条件」を開きます。', async (s) => { await s.menu('制約条件'); await ready(s) }],
        ['「制約」は、変えられない条件です。予算の上限が、これに当たります。', async (s) => { await s.look(cell(2, 3, 'input'), 1.7); await s.trace([cell(2, 2, 'button'), cell(2, 3, 'input')], { ms: 400, stay: 500 }) }],
        ['「前提条件」は、たぶんこうだと、仮に決めていることです。', async (s) => { await s.look(cell(4, 3, 'input'), 1.7); await s.ring(cell(4, 2, 'button')) }],
        ['仕入先のうち何社が、電子の発注に対応できるか、という見込みもそうです。', async (s) => { await s.ring(cell(4, 3, 'input')) }],
        ['決めつけにならないように、分かっていないことは、こちらに入れます。', async (s) => { await s.trace([cell(4, 2, 'button'), cell(5, 2, 'button')], { ms: 400, stay: 700 }) }],
        ['見込みが外れると、計画も変わります。そのため、分けて書いておきます。', async (s) => { await s.look(null); await s.click(kind('前提条件'), { ms: 700 }) }],
      ],
    },
    {
      title: '条件を書いて追加する',
      video: [
        ['では、新しい条件を1つ足してみます。', start('/constraints')],
        ['種別は「制約」のまま、内容に、発注書の保管の決まりを入れます。', async (s) => { await s.fill(l('制約条件（例'), '発注書は7年間保管する', 150) }],
        ['「カテゴリ」は「法令」にして、「追加」を押します。', async (s) => { await s.fill(l('例：法令'), '法令', 180); await s.click(button('追加'), { ms: 500 }); await s.settle(300) }],
        ['「説明」には、理由や、誰に確かめたかを書きます。', async (s) => { await s.look(added(4, 'input'), 1.5); await s.fill(added(5, 'textarea'), '経理部に確認ずみ', 130) }],
        ['理由があると、後から見た人が、変えてよい条件かを判断できます。', async (s) => { await s.ring(added(5, 'textarea')) }],
        ['「領域」を選ぶと、どの業務の条件かも分かるようになります。', async (s) => { await s.look(null); await s.ring(added(6, 'button')) }],
        ['欄の外を押すと、自動で保存されます。', async (s) => { await s.away() }],
      ],
    },
    {
      title: '見直して、提案に使う',
      video: [
        ['続いて、書いた条件の見直し方です。', start('/constraints')],
        ['提案を作る前に、上のボタンで「制約」だけに絞ります。', async (s) => { await s.click(kind('制約'), { ms: 700 }) }],
        ['数字は、そのボタンに当てはまる条件の数です。', async (s) => { await s.trace([kind('制約'), kind('前提条件')], { ms: 400, stay: 500 }) }],
        ['1つずつ読んで、新しい業務の案が、条件に反していないかを見ます。', async (s) => { await s.trace([cell(1, 3, 'input'), cell(2, 3, 'input'), cell(3, 3, 'input')], { ms: 400, stay: 600 }) }],
        ['会議で前提が事実だと分かったら、種別を押して「制約」に変えます。', async (s) => { await s.click(kind('前提条件'), { ms: 500 }); await pause(900)(s); await s.click(cell(1, 2, 'button'), { ms: 500 }); await s.settle(300) }],
        ['押すとすぐに切り替わります。間違えたら、もう一度押せば戻ります。', async (s) => { await s.click(kind('すべて'), { ms: 500 }); await s.ring(c('main tbody tr:has(input[value^="主要仕入先30社"]) td:nth-child(2) button')) }],
      ],
    },
    {
      title: '気をつけること',
      video: [
        ['最後に、気をつけることを2つ紹介します。', start('/constraints')],
        ['1つめ。前提条件は、いつ、誰に確かめるかも、説明に書いておきます。', async (s) => { await tips(0)(s); await tips(1)(s) }],
        ['2つめ。ファイルから取り込むとき、「置換」は、今の一覧を消して入れ替えます。', tips(2)],
        ['先に「エクスポート」で、今の内容を保存しておくと安心です。', async (s) => { await s.hideBoard(); await s.ring(t('エクスポート', { tag: 'main button' })) }],
        ['制約条件の説明は、以上です。まず、予算や期限を1つ書いてみてください。', async (s) => { await s.ring(l('制約条件（例')) }],
      ],
    },
  ],
}
