import { button, c, dialog, dialogButton, l, pause, points, ring, t } from '../dsl.mjs'

const node = (text) => t(text, { tag: '.react-flow__node' })
const pane = c('.react-flow__pane')
const flow = c('.react-flow')
const card = (text, nth = 0) => t(text, { nth, tag: 'main button' })
/** 右側の編集の欄。1つめがラベル、2つめが根拠。 */
const label = c('main textarea', { nth: 0 })
const evidence = l('検証根拠・出典など')
const panel = (text) => t(text, { exact: true, tag: 'main button' })

/** あるノードの中のボタン。同じ名前のボタンがノードごとにあるので、目印を付けて探す。 */
async function inNode(s, text, name) {
  const element = await s.find(node(text))
  await element.evaluate((box, wanted) => {
    document.querySelectorAll('[data-guide]').forEach((item) => item.removeAttribute('data-guide'))
    const found = [...box.querySelectorAll('button')].find((item) => item.textContent.trim() === wanted)
    found?.setAttribute('data-guide', '')
  }, name)
  return c('[data-guide]')
}
const fit = async (s) => { await s.click(c('.react-flow__controls-fitview'), { ms: 350, after: 200 }) }
/** 欄を押して、手早く書く（短い文の間に収める）。 */
async function put(s, target, text, delay = 45) {
  await s.click(target, { ms: 300, after: 80 })
  await s.frame.evaluate(() => document.activeElement?.select?.())
  await s.type(text, delay)
}
/** ノードの上の帯のあたりを押す。まん中には、ボタンが並んでいるため。 */
const pick = (s, text, options = {}) => s.click(node(text), { dx: 0.55, dy: 0.09, ...options })
/** 増えたばかりのノードを選んで、名前を書く。 */
async function write(s, from, text, delay = 45) {
  await pick(s, from, { ms: 350, after: 250 })
  await put(s, label, text, delay)
}
const openMade = async (s, ctx) => {
  const trees = await ctx.get(`/projects/${ctx.id}/issue-trees`)
  await s.open(`${ctx.base}/issue-trees/${trees.find((tree) => tree.name === '検収に時間がかかる原因').id}`)
}
const full = async (s) => { if (await s.has(button('全画面'), 1500)) await s.click(button('全画面'), { ms: 350 }); await s.settle(300) }

const uses = points('課題ツリーを使う場面', ['困りごとの、本当の原因を掘り下げる', '打ち手を並べて、選ぶ', '広がった話を、論点ごとに整理する'])
const tips = points('うまく使うコツ', ['1つのノードには、1つのことだけを書く', '人のせいで止めず、仕組みの原因まで進む', '思いつきと、確かめた事実を分ける'])

export default {
  purpose: '1つの問題を枝分かれさせて、原因を探し、打ち手を選びます。読み方から、作り方、タスクへのつなげ方まで説明します。',
  chapters: [
    {
      title: '課題ツリーでできること',
      video: [
        ['課題ツリーの使い方を、くわしく説明します。', async (s, ctx) => { await s.open(`${ctx.base}/issue-trees/${ctx.tree}`); await full(s); await fit(s) }],
        ['課題ツリーは、1つの問題を枝分かれさせて、整理する機能です。', async (s) => { await s.trace([node('なぜ発注ミスが月10件'), node('入力・転記のプロセス'), node('発注量の決め方')], { ms: 800, stay: 300 }) }],
        ['左の大きな問いから、右へ進むほど、中身が具体的になります。', async (s) => { await s.trace([node('入力・転記のプロセス'), node('在庫数の目視転記で'), node('原因別に分類する'), node('主因と確定')], { ms: 450, stay: 200 }) }],
        ['これは、発注ミスが多い理由を考えたツリーです。', ring(node('なぜ発注ミスが月10件'))],
        ['意見を順に書き出すだけでは、抜けや重なりに気づきにくいものです。', async (s) => { await s.ring(null); await s.trace([node('FAX送信後の到達確認'), node('勘と経験頼みで')], { ms: 900, stay: 700 }) }],
        ['枝に分けておくと、どこまで考えたかを、全員で見渡せます。', async (s) => { await s.trace([node('主因ではない'), node('ダブルチェック'), node('なぜ発注ミスが月10件')], { ms: 600, stay: 300 }) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、困りごとの本当の原因を、掘り下げたいときです。', uses(1)],
        ['2つめは、考えられる打ち手を並べて、選びたいときです。', uses(2)],
        ['3つめは、話が広がりすぎて、論点を整理したいときです。', uses(3)],
      ],
    },
    {
      title: 'ツリーの読み方',
      video: [
        ['まず、このツリーを読んでみましょう。', null],
        ['1枚1枚の四角を「ノード」と呼びます。左の端が、出発点の課題です。', async (s) => { await s.look(node('なぜ発注ミスが月10件'), 2); await s.ring(node('なぜ発注ミスが月10件')) }],
        ['上の帯の色と、左上の小さな文字で、種類を見分けられます。', async (s) => { await pause(700)(s); await s.look(node('入力・転記のプロセス'), 2.1, { at: [0.6, 0.6] }); await s.ring(t('論点', { exact: true, tag: '.react-flow__node span', nth: 0 })) }],
        ['「論点」は、答えを出したい、個別の問いです。', async (s) => { await s.trace([node('入力・転記のプロセス')], { ms: 600 }); await s.ring(node('入力・転記のプロセス')) }],
        ['「仮説」は、たぶんこうだろう、という仮の答えです。', async (s) => { await s.look(node('在庫数の目視転記で'), 2, { at: [0.8, 0.7] }); await s.ring(node('在庫数の目視転記で')) }],
        ['「検証」は確かめる作業、「検証結果」は、確かめて分かったことです。', async (s) => { await s.look(node('主因と確定'), 2, { at: [0, 0.8] }); await s.ring(node('原因別に分類する')); await pause(2000)(s); await s.ring(node('主因と確定')) }],
        ['丸は確定、バツは否定です。転記の誤りが、主な原因だと分かりました。', async (s) => { await s.ring(t('○ 確定', { tag: '.react-flow__node span' })); await pause(2600)(s); await s.ring(node('主因と確定')) }],
        ['発注書の届き漏れは、少なかったので、否定されています。', async (s) => { await s.look(node('主因ではない'), 2, { at: [0.2, 0.5] }); await s.ring(node('主因ではない')) }],
        ['結果は左にも集まります。バツが1つでもあると「要再検討」と出ます。', async (s) => { await s.look(node('入力・転記のプロセス'), 2.1, { at: [0.6, 0.6] }); await s.ring(t('要再検討', { tag: '.react-flow__node div', nth: 1 })) }],
        ['緑は打ち手です。採用が決まると、選ばれなかったほうは薄くなります。', async (s) => { await s.look(node('ダブルチェック'), 1.9, { at: [0.6, 0] }); await s.trace([node('転記作業そのものを廃止'), node('ダブルチェック')], { ms: 800, stay: 900 }) }],
      ],
    },
    {
      title: 'ツリーの種類を選ぶ',
      video: [
        ['ツリーには、目的に合わせた種類があります。', async (s, ctx) => { await s.press('Escape'); await s.open(ctx.base) }],
        ['左のメニューから「課題ツリー」を開くと、6つの種類が並んでいます。', async (s) => { await s.menu('課題ツリー') }],
        ['「イシューツリー」は、何を調べるべきかを、問いの形で分けます。', async (s) => { await s.look(card('イシューツリー'), 1.6, { at: [0.8, 1.5] }); await s.ring(card('イシューツリー')) }],
        ['「Whyツリー」は、「なぜ」を繰り返して、原因を探します。', ring(card('Whyツリー'))],
        ['その隣は、業務や費用を部分に分けて、全体をつかむときに使います。', async (s) => { await s.look(card('Whatツリー'), 1.6, { at: [0.2, 1.5] }); await s.ring(card('Whatツリー')) }],
        ['「Howツリー」は、どうすればよいか、打ち手を広く出すときです。', async (s) => { await s.look(card('Howツリー'), 1.6, { at: [0.8, 0.5] }); await s.ring(card('Howツリー')) }],
        ['ほかに、やることを漏れなく並べる種類と、「KPIツリー」があります。', async (s) => { await s.look(card('KPIツリー'), 1.6, { at: [0.2, 0.5] }); await s.ring(card('MECEアクションツリー')); await pause(2600)(s); await s.ring(card('KPIツリー')) }],
        ['原因がまだ分からないときは、「Whyツリー」から始めてみてください。', async (s) => { await s.look(null); await s.trace([card('Whyツリー')], { ms: 900 }); await s.ring(card('Whyツリー')) }],
        ['種類は、書き始めの型です。後から、別の種類のノードも混ぜられます。', async (s) => { await s.look(null); await s.trace([card('イシューツリー'), card('KPIツリー')], { ms: 1100, stay: 400 }) }],
      ],
    },
    {
      title: '新しいツリーを作る',
      video: [
        ['では、新しいツリーを作ります。', async (s, ctx) => { await s.open(`${ctx.base}/issue-trees`) }],
        ['例は、届いた品物を確かめる「検収」に、時間がかかっている課題です。', async (s) => { await s.trace([t('課題ツリー', { exact: true, tag: 'main h1' }), card('Whyツリー')], { ms: 1000, stay: 700 }) }],
        ['「Whyツリー」の枠を押すと、作成の画面が開きます。', async (s) => { await s.click(card('Whyツリー')); await s.settle(200); await s.click(t('Whyツリー', { tag: '[role="dialog"] button' }), { ms: 250, after: 200 }); await s.look(dialog, 1.35, { at: [0.5, 0.4] }) }],
        ['選んだ種類に合わせて、使い方の説明と、書き始めの例が出ます。', ring(t('開始例', { exact: true, nth: 0 }))],
        ['次の欄では、登録済みの課題を、出発点として選べます。', async (s) => { await s.ring(c('[role="dialog"] [role="combobox"]')); await pause(1200)(s); await s.click(c('[role="dialog"] [role="combobox"]')); await s.ring(null) }],
        ['ここでは、照合に1日30分かかっている、という課題を選びます。', async (s) => { await pause(900)(s); await s.click(t('照合に1日30分', { tag: '[role="option"]' }), { ms: 900 }) }],
        ['ツリー名は「検収に時間がかかる原因」とします。', async (s) => { await s.look(l('売上が前年比-10%'), 1.5); await s.fill(l('売上が前年比-10%'), '検収に時間がかかる原因', 110) }],
        ['「GAPから取り込む」を押すと、課題の文章が、下の欄に入ります。', async (s) => { await s.look(l('なぜ売上が下がったのか'), 1.5); await s.click(t('GAPから取り込む', { tag: 'button' }), { ms: 900 }) }],
        ['そのままでもよいのですが、問いの形に直すと、考えやすくなります。', async (s) => { await pause(600)(s); await s.fill(l('なぜ売上が下がったのか'), 'なぜ、検収の照合に1日30分かかるのか？', 90) }],
        ['「作成」を押すと、一覧にツリーが加わります。', async (s) => { await s.look(null); await s.click(dialogButton('作成'), { ms: 600 }); await s.settle(400); await s.ring(t('検収に時間がかかる原因', { nth: 0 })) }],
      ],
    },
    {
      title: '原因を掘り下げる',
      video: [
        ['作ったツリーを開いて、原因を掘り下げます。', openMade],
        ['上には、もとの課題が出ています。何のためのツリーか、すぐ分かります。', ring(t('起点のGAP（課題）', { nth: 0 }))],
        ['「なぜ?」を押すと、右側に、原因のノードが増えます。', async (s) => { const plus = await inNode(s, '1日30分かかるのか', 'なぜ?'); await s.ring(plus); await pause(700)(s); await s.click(plus, { ms: 700 }); await s.ring(null); await s.settle(300) }],
        ['増えたノードを押すと、編集の画面が開きます。', async (s) => { await pick(s, '新しい原因', { ms: 800 }); await s.settle(200); await s.look(label, 1.6, { at: [0.3, 0] }) }],
        ['「ラベル」に、原因を1つだけ書きます。', async (s) => { await s.fill(label, '納品書と控えを、1枚ずつ見比べている', 90) }],
        ['2つのことを1枚に書くと、後で確かめにくくなるからです。', ring(label)],
        ['欄の外を押すと、自動で保存されます。', async (s) => { await s.look(null); await s.click(pane, { dx: 0.12, dy: 0.85, ms: 700 }); await s.settle(300) }],
        ['同じように、もう1つの原因「荷物が午前に集中している」も足します。', async (s) => { await s.click(await inNode(s, '1日30分かかるのか', 'なぜ?'), { ms: 400, after: 250 }); await s.settle(200); await fit(s); await write(s, '新しい原因', '荷物が午前に集中している', 40); await s.click(pane, { dx: 0.12, dy: 0.85, ms: 300, after: 200 }) }],
        ['間違えて足したら、ごみ箱で消せます。先の枝も一緒に消えるので、注意してください。', async (s) => { await fit(s); await s.look(node('荷物が午前に'), 1.5); await s.ring(c('.react-flow__node button[title*="削除"]', { nth: 2 })) }],
        ['次は、1つめの原因に、もう一度「なぜ」と問いかけます。', async (s) => { await s.look(null); await s.point(node('1枚ずつ見比べている')); await s.ring(node('1枚ずつ見比べている')) }],
        ['「さらに なぜ?」を押して、「発注の控えが紙しかない」と書きます。', async (s) => { await s.click(await inNode(s, '1枚ずつ見比べている', 'さらに なぜ?'), { ms: 500, after: 250 }); await s.settle(200); await fit(s); await write(s, '新しい原因', '発注の控えが紙しかない', 50); await s.click(pane, { dx: 0.12, dy: 0.85, ms: 300, after: 200 }) }],
        ['自分たちで手を打てる所まで進んだら、掘り下げは十分です。', async (s) => { await fit(s); await s.trace([node('1日30分かかるのか'), node('1枚ずつ見比べている'), node('控えが紙しかない')], { ms: 450, stay: 300 }) }],
      ],
    },
    {
      title: '確からしさを記録する',
      video: [
        ['書いただけの原因は、まだ思いつきです。確からしさを記録します。', openMade],
        ['原因のノードを選ぶと、「検証状態」の欄が出ます。', async (s) => { await pick(s, '1枚ずつ見比べている', { ms: 800 }); await s.settle(200); await s.look(t('検証状態', { exact: true, tag: 'main label' }), 1.7, { at: [0.5, 3] }); await s.ring(t('検証状態', { exact: true, tag: 'main label' })) }],
        ['事実で確かめられたら「確定」を選びます。', async (s) => { await s.click(panel('○ 確定'), { ms: 700 }); await s.settle(200) }],
        ['印象で決めず、数字や記録を見てから選ぶと、後で説明しやすくなります。', async (s) => { await s.trace([panel('○ 確定'), panel('× 否定')], { ms: 800, stay: 600 }) }],
        ['選んだ印は、ノードの右上にも出ます。', async (s) => { await s.look(node('1枚ずつ見比べている'), 1.6, { at: [0.7, 0.2] }); await s.ring(t('○ 確定', { tag: '.react-flow__node span' })) }],
        ['「根拠」には、誰に聞いたか、何の記録を見たかを残します。', async (s) => { await s.look(evidence, 1.7); await s.fill(evidence, '倉庫リーダーに聞き取り。入荷8件で約30分', 70) }],
        ['違っていた原因は「否定」にします。消さずに残すのが、おすすめです。', async (s) => { await s.look(null); await pick(s, '荷物が午前に', { ms: 450 }); await s.settle(200); await s.click(panel('× 否定'), { ms: 450 }); await fit(s) }],
        ['後で同じ話が出ても、もう確かめたと伝えられます。', async (s) => { await s.settle(200); await s.look(node('荷物が午前に'), 1.6); await s.ring(node('荷物が午前に')) }],
        ['まだなら「未確認」、人に聞くなら「要ヒアリング」を選びます。', async (s) => { await s.look(panel('△ 未確認'), 1.8); await s.ring(panel('△ 未確認')); await pause(1600)(s); await s.ring(panel('? 要ヒアリング')) }],
      ],
    },
    {
      title: '打ち手を比べて選ぶ',
      video: [
        ['原因が見えたら、打ち手を考えます。', openMade],
        ['右端の原因で「他」を押し、「打ち手候補を追加」を選びます。', async (s) => { await s.click(await inNode(s, '控えが紙しかない', '他'), { ms: 900 }); await pause(700)(s); await s.click(t('打ち手候補を追加', { tag: '[role="menuitem"]' }), { ms: 700 }); await s.settle(200) }],
        ['1つめは「入荷予定と画面で照合する」です。', async (s) => { await fit(s); await write(s, '新しい打ち手候補', '入荷予定と画面で照合する', 60); await s.click(pane, { dx: 0.12, dy: 0.85, ms: 300, after: 200 }) }],
        ['もう1つ、「照合の担当を1人増やす」という案も並べます。', async (s) => { await s.click(await inNode(s, '控えが紙しかない', '他'), { ms: 350, after: 200 }); await s.click(t('打ち手候補を追加', { tag: '[role="menuitem"]' }), { ms: 300, after: 200 }); await s.settle(200); await fit(s); await write(s, '新しい打ち手候補', '照合の担当を1人増やす', 35) }],
        ['いきなり1つに決めず、2つ以上を出して比べるのが、おすすめです。', async (s) => { await s.click(pane, { dx: 0.12, dy: 0.85, ms: 400, after: 200 }); await s.settle(200); await fit(s); await s.trace([node('入荷予定と画面で'), node('担当を1人増やす')], { ms: 450, stay: 400 }) }],
        ['打ち手を選ぶと、「推奨」の欄が出ます。', async (s) => { await pick(s, '入荷予定と画面で', { ms: 600 }); await s.settle(200); await fit(s); await s.ring(t('推奨', { exact: true, tag: 'main label' })) }],
        ['進めるものを「採用」にすると、もう1つは薄い表示になります。', async (s) => { await s.click(panel('採用'), { ms: 800 }); await s.settle(300); await s.look(node('担当を1人増やす'), 1.5); await s.ring(node('担当を1人増やす')) }],
        ['迷っているものは「保留」にして、理由を「根拠」に書いておきます。', async (s) => { await s.look(null); await pick(s, '担当を1人増やす', { ms: 500 }); await s.settle(100); await s.click(panel('保留'), { ms: 400 }); await put(s, evidence, '費用が続くため') }],
      ],
    },
    {
      title: 'タスクにつなげる',
      video: [
        ['決めたことは、そのままタスクにできます。', openMade],
        ['採用した打ち手を選ぶと、「実行タスクを作成」が出ます。', async (s) => { await pick(s, '入荷予定と画面で', { ms: 800 }); await s.settle(200); await fit(s); await s.look(t('実行タスクを作成', { tag: 'main button' }), 1.6); await s.ring(t('実行タスクを作成', { tag: 'main button' })) }],
        ['押すと、打ち手の名前が入ったタスクが、登録されます。', async (s) => { await s.click(t('実行タスクを作成', { tag: 'main button' }), { ms: 600 }); await s.settle(300); await s.ring(t('実行: 入荷予定', { nth: 0, tag: 'main a' })) }],
        ['ノードにも件数が付くので、動き出した打ち手が分かります。', async (s) => { await s.look(node('入荷予定と画面で'), 1.8); await s.ring(t('実行タスク 1', { tag: '.react-flow__node div' })) }],
        ['原因のノードなら「調査タスクを作成」です。調べる仕事を頼めます。', async (s) => { await s.look(null); await pick(s, '控えが紙しかない', { ms: 700 }); await s.settle(200); await s.ring(t('調査タスクを作成', { tag: 'main button' })) }],
        ['作ったタスクは、「タスク」の画面にも並びます。', async (s) => { await s.ring(null); await pick(s, '入荷予定と画面で', { ms: 500, after: 250 }); await s.settle(200); await s.ring(t('タスク一覧で開く', { tag: 'main a, main button' })) }],
        ['1つずつ開いて、担当と期限を決めておきましょう。', async (s) => { await s.click(t('実行: 入荷予定', { nth: 0, tag: 'main a' }), { ms: 600 }); await s.settle(500) }],
      ],
    },
    {
      title: '候補を増やす',
      video: [
        ['考えが止まったときは、候補を出してもらえます。', async (s, ctx) => { await openMade(s, ctx) }],
        ['ノードの「AI候補」を押すと、AIが、前後の内容に合う候補を作ります。', async (s) => { await s.look(node('1枚ずつ見比べている'), 1.7); await s.ring(await inNode(s, '1枚ずつ見比べている', 'AI候補')); await s.point(await inNode(s, '1枚ずつ見比べている', 'AI候補')) }],
        ['候補の一覧から、使うものだけを選んで、ツリーに加える流れです。', async (s) => { await s.look(null); await s.trace([node('1枚ずつ見比べている'), node('控えが紙しかない')], { ms: 900, stay: 700 }) }],
        ['AIは現場を見ていません。加えた後で、事実かどうかを確かめてください。', async (s) => { await pick(s, '控えが紙しかない', { ms: 700 }); await s.settle(200); await s.ring(t('検証状態', { exact: true, tag: 'main label' })) }],
        ['「例を挿入」は、書き方の見本を入れます。自分たちの言葉に直して使います。', async (s) => { await s.ring(await inNode(s, '控えが紙しかない', '例を挿入')) }],
        ['「発想法」は、考える切り口を選んで、自分で答えを書く方法です。', async (s) => { await s.ring(null); await s.click(await inNode(s, '控えが紙しかない', '発想法'), { ms: 800 }); await s.settle(300); await s.look(dialog, 1.2) }],
        ['行き詰まり方に合う切り口を選ぶと、問いかけが並びます。', async (s) => { await s.trace([t('こんな時に', { nth: 0 }), t('こんな時に', { nth: 2 })], { ms: 700, stay: 300 }); await s.click(t('横展開', { tag: '[role="dialog"] button' }), { ms: 700 }) }],
        ['会議のメモがあるなら、「テキストから取り込み」も便利です。', async (s) => { await s.look(null); await s.press('Escape'); await s.settle(200); await s.click(t('テキストから取り込み', { tag: 'main button' }), { ms: 900 }); await s.settle(200) }],
        ['行の頭を下げて書いた箇条書きが、そのまま枝の形になります。', async (s) => { await s.look(dialog, 1.4); await s.fill(c('[role="dialog"] textarea'), '- [?] 仕入先ごとに納品書の形が違う\n  - [△] 書式を決めていない', 55) }],
        ['「取り込む」を押すと、ツリーにまとめて加わります。', async (s) => { await s.click(dialogButton('取り込む'), { ms: 700 }); await s.settle(500); await s.look(null); await fit(s) }],
      ],
    },
    {
      title: '見やすくして、共有する',
      video: [
        ['枝が増えてきたら、見た目を整えます。', async (s, ctx) => { await s.open(`${ctx.base}/issue-trees/${ctx.tree}`) }],
        ['ノードは、つかんで動かせます。動かした場所は、保存されます。', async (s) => { await s.drag(node('勘と経験頼みで'), { by: [170, 60] }, { fromAt: [0.5, 0.12], ms: 1500 }); await s.settle(300) }],
        ['「整形」を押すと、重ならない並びに戻ります。', async (s) => { await s.click(button('整形'), { ms: 900 }); await s.settle(500) }],
        ['「広げる」と「狭める」では、ノードの間隔を変えられます。', async (s) => { await s.click(button('広げる'), { ms: 700 }); await s.settle(200); await pause(500)(s); await s.click(button('狭める'), { ms: 600 }) }],
        ['「全画面」にすると、左のメニューが隠れて、広く使えます。', async (s) => { await s.click(button('全画面'), { ms: 700 }); await s.settle(400); await fit(s) }],
        ['手元に控えを残すなら、「エクスポート」で、ファイルに書き出します。', async (s) => { await s.press('Escape'); await s.settle(200); await s.ring(button('エクスポート')); await s.point(button('エクスポート')) }],
        ['「インポート」は、今のツリーを、ファイルの中身で置き換えます。', async (s) => { await s.ring(button('インポート')); await s.point(button('インポート')) }],
        ['ファイルにない枝は消えるので、先に控えを取ってから使ってください。', async (s) => { await s.ring(null); await s.trace([button('エクスポート'), button('インポート')], { ms: 900, stay: 600 }) }],
        ['人に見せるときは「共有」から、見るだけのリンクを発行します。', async (s) => { await s.click(button('共有'), { ms: 900 }); await s.settle(300); await s.look(dialog, 1.4) }],
        ['「一般公開」は、リンクを知っていれば、誰でも見られます。', ring(t('一般公開', { tag: '[role="dialog"] button' }))],
        ['社内の課題なら、「組織メンバーのみ」を選んでおくと安心です。', async (s) => { await s.click(t('組織メンバーのみ', { tag: '[role="dialog"] button' }), { ms: 700 }); await s.ring(t('組織メンバーのみ', { tag: '[role="dialog"] button' })) }],
      ],
    },
    {
      title: 'うまく使うコツ',
      video: [
        ['最後に、うまく使うコツを3つ紹介します。', async (s) => { await s.press('Escape') }],
        ['1つめ。1つのノードには、1つのことだけを書きます。', async (s) => { await tips(0)(s); await tips(1)(s) }],
        ['2つめ。人のせいで止めずに、仕組みの原因まで進みます。', tips(2)],
        ['3つめ。思いつきと、確かめた事実を、分けておきます。', tips(3)],
        ['採用した打ち手は、「ロードマップ」にも書いて、進める時期を決めていきましょう。', async (s, ctx) => { await s.open(`${ctx.base}/issue-trees`); await s.hideBoard(); await s.ring(t('ロードマップ', { exact: true, tag: 'aside a, aside button, nav a, nav button' })) }],
        ['課題ツリーの説明は、以上です。困りごとを1つ、枝に分けてみてください。', async (s) => { await s.ring(null); await s.point(card('Whyツリー')); await s.ring(card('Whyツリー')) }],
      ],
    },
  ],
}
