import { button, c, dialog, dialogButton, l, pause, points, ring, t } from '../dsl.mjs'

/** 文章に text を含む行の、selector に合う欄。表の文章は入力欄の中にあるので、値で探す。 */
async function cell(s, text, selector) {
  await s.find(c('main tbody textarea', { nth: 0 }))
  await s.frame.evaluate((wanted, css) => {
    document.querySelectorAll('[data-guide]').forEach((item) => item.removeAttribute('data-guide'))
    const row = [...document.querySelectorAll('main tbody tr')].find((item) => [...item.querySelectorAll('textarea')].some((area) => area.value.includes(wanted)))
    row?.querySelector(css)?.setAttribute('data-guide', '')
  }, text, selector)
  return c('[data-guide]')
}
const ASIS = 'textarea[aria-label^="ASIS"]'
const TOBE = 'textarea[aria-label^="TOBE"]'
const DIFF = 'textarea[placeholder^="差分"]'
const PRIORITY = 'td:nth-child(5) button'
const OWNER = 'input[placeholder="担当者"]'
const STATE = 'td:nth-child(7) span'
const SCOPE = 'td:nth-child(7) button'
const TREE = 'td:nth-child(8) button, td:nth-child(8) a'
const DONE = 'button[title="解決済みにする"]'
const REMOVE = 'button[title="削除"]'

const head = (text) => t(text, { nth: 0, tag: 'main th' })
const tab = (text) => t(text, { tag: '[role="tab"]' })
const option = (text) => t(text, { exact: true, tag: '[role="option"]' })
const filter = (nth) => c('main [role="tabpanel"] button[role="combobox"]', { nth })
const list = (s, ctx) => s.open(`${ctx.base}/gap-items`)
const uses = points('GAPを使う場面', ['聞き取りで出た困りごとを、整理する', '何から直すかを、みんなで決める', '決めた課題の、打ち手を考え始める'])
const tips = points('うまく使うコツ', ['数字を入れて書く', '1行には、課題を1つだけ', '解決の方法ではなく、差を書く'])

export default {
  purpose: '今の姿と、こうありたい姿を並べて、その差を課題として書きためます。書き方から、優先度の決め方、抜けの見つけ方まで説明します。',
  // 書きかけの課題の例。見本データの課題は、どれも3つの欄がそろっている。
  prepare: async (ctx) => {
    await ctx.post(`/projects/${ctx.id}/gap-items`, { businessArea: '調達/返品', asisDescription: '不良品の返品を、仕入先ごとに違う用紙で連絡している', priority: 'LOW' })
  },
  chapters: [
    {
      title: 'GAPでできること',
      video: [
        ['GAPの使い方を、くわしく説明します。', list],
        ['GAPとは、今の姿と、こうありたい姿との差のことです。', async (s) => { await s.trace([head('ASIS'), head('TOBE'), head('GAP')], { ms: 600, stay: 350 }) }],
        ['この画面では、その差を課題として、1行ずつ書きためます。', async (s) => { await s.ring(await cell(s, '転記ミスが月3', DIFF)) }],
        ['1行めは、発注の数字を手で写していて、間違いが起きている課題です。', async (s) => { await s.look(await cell(s, '転記ミスが月3', TOBE), 1.6); await s.ring(await cell(s, '転記ミスが月3', DIFF)) }],
        ['「忙しい」「大変だ」という声だけでは、何を直せばよいか決まりません。', async (s) => { await s.trace([await cell(s, '転記ミスが月3', ASIS)], { ms: 900, stay: 900 }) }],
        ['今と目標を並べて書くと、直す所が、はっきりしてきます。', async (s) => { await s.ring(await cell(s, '転記ミスが月3', ASIS)); await pause(1500)(s); await s.ring(await cell(s, '転記ミスが月3', TOBE)) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、聞き取りで出た困りごとを、整理したいときです。', uses(1)],
        ['2つめは、何から直すかを、みんなで決めたいときです。', uses(2)],
        ['3つめは、決めた課題について、打ち手を考え始めるときです。', uses(3)],
      ],
    },
    {
      title: '一覧の読み方',
      video: [
        ['まず、一覧の読み方を見てみましょう。', async (s, ctx) => { await s.open(ctx.base) }],
        ['左のメニューの「GAP」から開きます。', async (s) => { await s.menu('GAP（課題）') }],
        ['左端の「業務領域」は、どの仕事の課題かを表しています。', async (s) => { await s.look(head('業務領域'), 1.6, { at: [0.5, 3] }); await s.ring(head('業務領域')) }],
        ['「ASIS」の列は、今の仕事のやり方です。', async (s) => { await s.look(head('ASIS'), 1.6, { at: [0.5, 3] }); await s.ring(head('ASIS')) }],
        ['「TOBE」の列には、こうなっていたい、という姿を書きます。', ring(head('TOBE'))],
        ['黄色い「GAP」の列が、2つの差です。ここが、解決したい課題になります。', async (s) => { await s.look(head('GAP'), 1.6, { at: [0.5, 3] }); await s.ring(head('GAP')) }],
        ['右側では、優先度、担当、状態が分かります。', async (s) => { await s.look(head('担当'), 1.6, { at: [0.8, 3] }); await s.trace([head('優先度'), head('担当'), head('状態')], { ms: 350, stay: 250 }) }],
        ['行の左端の線も、優先度の色です。赤が高く、オレンジが中くらいです。', async (s) => { await s.look(null); await s.ring(null); await s.trace([c('main tbody tr:nth-child(1) td:nth-child(1)'), c('main tbody tr:nth-child(3) td:nth-child(1)')], { ms: 800, stay: 700 }) }],
        ['右上には、まだ残っている課題と、解決した課題の数が出ます。', async (s) => { await s.ring(t('OPEN 7', { tag: 'main span' })); await pause(1700)(s); await s.ring(t('RESOLVED 0', { tag: 'main span' })) }],
      ],
    },
    {
      title: '課題を追加する',
      video: [
        ['では、課題を1つ追加してみます。', list],
        ['例は、仕入先に電話をかけて、納期を確かめている仕事です。', async (s) => { await s.point(button('GAP追加')); await s.ring(button('GAP追加')) }],
        ['「GAP追加」を押します。', async (s) => { await s.click(button('GAP追加')); await s.settle(200) }],
        ['「対象業務」で業務フローを選ぶと、「業務領域」に、その名前が入ります。', async (s) => { await s.look(c('[role="dialog"] button[role="combobox"]', { nth: 0 }), 1.5); await s.ring(c('[role="dialog"] button[role="combobox"]', { nth: 0 })) }],
        ['「業務領域」には、どの仕事の話かを短く書きます。', async (s) => { await s.look(l('例: 受発注業務'), 1.5); await s.fill(l('例: 受発注業務'), '調達/納期確認', 130) }],
        ['入力が要るのは、この欄だけです。残りは、分かった所から埋めてかまいません。', ring(l('例: 受発注業務'))],
        ['「ASIS」には、今のやり方を、件数や時間を入れて書きます。', async (s) => { await s.look(l('例: 紙の注文書'), 1.5, { at: [1, 0.5] }); await s.fill(l('例: 紙の注文書'), '仕入先に電話で納期を確認。1日15件、1件5分', 85) }],
        ['「TOBE」には、どうなっていたいかを書きます。', async (s) => { await s.fill(l('例: Webフォーム'), '納期の回答を、画面で一覧できる', 95) }],
        ['「GAP」には、その差と、困ることを書きます。', async (s) => { await s.look(l('例: 手入力による'), 1.5); await s.fill(l('例: 手入力による'), '確認に毎日75分。遅れに気づくのが遅い', 85) }],
        ['「優先度」と「担当」も決めて、「追加」を押します。', async (s) => { await s.look(null); await s.fill(l('例: 山田太郎'), '佐藤（購買）', 60); await s.click(dialogButton('追加'), { ms: 450 }); await s.settle(200) }],
        ['一覧に、新しい行が加わりました。', async (s) => { const added = await cell(s, '確認に毎日75分', DIFF); await s.look(added, 1.4); await s.ring(added) }],
        ['後から直すときは、一覧の文章を押して、そのまま書き換えます。', async (s) => { await s.append(await cell(s, '確認に毎日75分', DIFF), '。欠品の原因にもなる', 80) }],
        ['欄の外を押すと、自動で保存されます。', async (s) => { await s.look(null); await s.click(t('フィルタ', { exact: true, nth: 0, tag: 'main div' }), { ms: 700 }); await s.settle(200) }],
      ],
    },
    {
      title: '伝わる書き方',
      video: [
        ['同じ課題でも、書き方で伝わり方が変わります。', list],
        ['「ASIS」に「時間がかかる」とだけ書くと、人によって受け取り方が違います。', async (s) => { await s.look(await cell(s, '確認に毎日75分', ASIS), 1.7); await s.ring(await cell(s, '確認に毎日75分', ASIS)) }],
        ['「1日15件、1件5分」のように書くと、大きさが、ほかの人にも伝わります。', async (s) => { await s.trace([await cell(s, '確認に毎日75分', ASIS)], { ms: 900, stay: 1200 }) }],
        ['正確な数字がなければ、「約」を付けた、おおよその数でかまいません。', async (s) => { await s.ring(await cell(s, '確認に毎日75分', ASIS)) }],
        ['「TOBE」に、道具の名前だけを書くのは、避けましょう。', async (s) => { await s.look(await cell(s, '確認に毎日75分', TOBE), 1.7); await s.ring(await cell(s, '確認に毎日75分', TOBE)) }],
        ['先に道具を決めると、ほかの方法を考えにくくなるからです。', async (s) => { await s.trace([await cell(s, '確認に毎日75分', TOBE)], { ms: 900, stay: 900 }) }],
        ['「一覧できる」「待たずに済む」のように、仕事がどう変わるかを書きます。', async (s) => { await s.ring(await cell(s, '確認に毎日75分', TOBE)) }],
        ['「GAP」には、その差のせいで何が困るのかまで、書いておきます。', async (s) => { await s.look(await cell(s, '確認に毎日75分', DIFF), 1.7); await s.ring(await cell(s, '確認に毎日75分', DIFF)) }],
        ['もう1つ、2行めの課題を見てください。', async (s) => { await s.look(await cell(s, '二重入力', DIFF), 1.6); await s.ring(await cell(s, '二重入力', DIFF)) }],
        ['二重入力の話と、届いたかを確認する話が、一緒に書かれています。', async (s) => { await s.trace([await cell(s, '二重入力', DIFF)], { ms: 900, stay: 900 }) }],
        ['これでは、1つが片づいても、解決済みにできません。', async (s) => { await s.look(await cell(s, '二重入力', DONE), 1.6); await s.ring(await cell(s, '二重入力', DONE)) }],
        ['もとの行は、二重入力の話だけに直します。', async (s) => { await s.look(await cell(s, '二重入力', DIFF), 1.6); await s.fill(await cell(s, '二重入力', DIFF), '台帳との二重入力に、週5時間かかっている', 55) }],
        ['届いたかの確認は、「GAP追加」で、別の行に分けておきましょう。', async (s) => { await s.look(null); await s.click(t('フィルタ', { exact: true, nth: 0, tag: 'main div' }), { ms: 400 }); await s.ring(button('GAP追加')); await s.point(button('GAP追加')) }],
      ],
    },
    {
      title: '業務フローとつなぐ',
      video: [
        ['課題は、業務フローと結びつけられます。', list],
        ['文章の下の欄で、今の流れと、あるべき流れを選びます。', async (s) => { await s.look(c('main tbody tr:nth-child(1) td:nth-child(2) button'), 1.6, { at: [0.8, 1] }); await s.ring(c('main tbody tr:nth-child(1) td:nth-child(2) button')); await pause(1500)(s); await s.ring(c('main tbody tr:nth-child(1) td:nth-child(3) button')) }],
        ['選ぶと、左の列に、フローの名前が付きます。', async (s) => { await s.look(l('ASISフローを開く'), 1.6); await s.ring(l('ASISフローを開く')) }],
        ['追加した行でも、「ASIS」の下で「発注業務」を選んでみます。', async (s) => { await s.look(null); await s.click(await cell(s, '確認に毎日75分', 'td:nth-child(2) button'), { ms: 700 }); await pause(500)(s); await s.click(t('発注業務（現状）', { tag: '[role="option"]' }), { ms: 600 }); await s.settle(300) }],
        ['「TOBE」のほうも、同じように選べます。', async (s) => { await s.ring(await cell(s, '確認に毎日75分', 'td:nth-child(3) button')) }],
        ['名前を押せば、そのフローが開きます。', async (s) => { await s.look(await cell(s, '確認に毎日75分', 'a[title="ASISフローを開く"]'), 1.6); await s.ring(await cell(s, '確認に毎日75分', 'a[title="ASISフローを開く"]')) }],
        ['打ち合わせで「どの作業の話か」と聞かれたとき、図で見せられます。', async (s) => { await s.look(null); await s.click(await cell(s, '確認に毎日75分', 'a[title="ASISフローを開く"]'), { ms: 800 }); await s.settle(600) }],
      ],
    },
    {
      title: '優先度を決めて、絞り込む',
      video: [
        ['数が増えてきたら、優先度で整理します。', list],
        ['「優先度」の欄は、高い、中くらい、低いの、3つから選びます。', async (s) => { await s.click(await cell(s, '確認に毎日75分', PRIORITY), { ms: 800 }) }],
        ['納期の遅れは欠品につながるので、いちばん高くしておきます。', async (s) => { await pause(1000)(s); await s.click(option('HIGH'), { ms: 800 }); await s.settle(300) }],
        ['困る人の多さと、起きる回数で考えると、優先度を決めやすくなります。', async (s) => { await s.ring(await cell(s, '確認に毎日75分', PRIORITY)) }],
        ['全部を高くすると、順番が決まりません。高いものは、少しに絞りましょう。', async (s) => { await s.trace([c('main tbody tr:nth-child(1) td:nth-child(5)'), c('main tbody tr:nth-child(3) td:nth-child(5)')], { ms: 800, stay: 700 }) }],
        ['「担当」には、進める人の名前を書きます。空のままだと、話が止まりがちです。', async (s) => { await s.look(await cell(s, '確認に毎日75分', OWNER), 1.6); await s.ring(await cell(s, '確認に毎日75分', OWNER)) }],
        ['上の「フィルタ」では、優先度や状態で、行を絞り込めます。', async (s) => { await s.look(null); await s.click(filter(0), { ms: 600 }); await pause(300)(s); await s.click(option('HIGH'), { ms: 600 }); await s.settle(300) }],
        ['見出しを押すと、並べ替えもできます。もう一度押すと、逆の順番です。', async (s) => { await s.click(filter(0), { ms: 300, after: 200 }); await s.click(option('すべて'), { ms: 300 }); await s.settle(200); await s.click(head('優先度'), { ms: 500 }); await pause(500)(s); await s.click(head('優先度'), { ms: 200 }) }],
        ['今回は扱わないと決めた課題は、「対象」を押して、対象外にします。', async (s) => { await s.click(head('優先度'), { ms: 300 }); await s.ring(await cell(s, '月末しか', SCOPE)); await s.point(await cell(s, '月末しか', SCOPE)) }],
        ['対象外の行は、灰色で残ります。検討したという記録になります。', async (s) => { const out = await cell(s, '見込み精度', SCOPE); await s.look(out, 1.4); await s.ring(out) }],
        ['「対応対象のみ」を押すと、扱う課題だけの一覧になります。', async (s) => { await s.look(null); await s.click(t('対応対象のみ', { tag: 'main button' }), { ms: 800 }); await s.settle(200) }],
        ['対象外の課題は、「ロードマップ」にも出なくなります。', async (s) => { await s.ring(t('スコープ外 1', { tag: 'main span' })) }],
      ],
    },
    {
      title: '打ち手を考え始める',
      video: [
        ['課題が決まったら、打ち手を考えていきます。', list],
        ['行の右側にある「課題ツリーを作成」を押します。', async (s) => { await s.ring(await cell(s, '確認に毎日75分', TREE)); await pause(900)(s); await s.ring(null); await s.click(await cell(s, '確認に毎日75分', TREE), { ms: 700 }); await s.settle(600) }],
        ['課題の文章を出発点にして、打ち手を枝分かれさせる画面が開きました。', async (s) => { await s.ring(t('確認に毎日75分', { tag: '.react-flow__node' })) }],
        ['作られるのは、打ち手を広く出すための「Howツリー」です。', ring(t('Howツリー', { nth: 0, tag: 'main span' }))],
        ['原因がまだ分からない課題は、先に「Whyツリー」で掘り下げてください。', async (s) => { await s.trace([t('確認に毎日75分', { tag: '.react-flow__node' })], { ms: 900, stay: 900 }) }],
        ['ツリーで選んだ打ち手は、同じ画面から、タスクにもできます。', async (s) => { await s.trace([t('起点のGAP', { nth: 0 }), t('確認に毎日75分', { tag: '.react-flow__node' })], { ms: 800, stay: 600 }) }],
        ['一覧に戻ると、ボタンが「ツリーを開く」に変わっています。', async (s, ctx) => { await list(s, ctx); await s.ring(await cell(s, '確認に毎日75分', TREE)) }],
        ['どの課題の検討が始まっているか、一覧だけで見分けられます。', async (s) => { await s.trace([await cell(s, '確認に毎日75分', TREE), await cell(s, '転記ミスが月3', TREE)], { ms: 900, stay: 800 }) }],
      ],
    },
    {
      title: '抜けを見つける',
      video: [
        ['書きためた課題に、抜けがないかを確かめます。', list],
        ['「対応表」のタブを開くと、3つの欄がそろっているかが分かります。', async (s) => { await s.click(tab('対応表'), { ms: 800 }); await s.settle(400); await s.ring(t('3要素揃い', { nth: 0, tag: 'main span' })) }],
        ['緑の印は、今の姿、目標、差のそれぞれに、文章があるという意味です。', async (s) => { await s.look(t('対応表', { nth: 0, tag: 'main th' }), 1.7, { at: [0.5, 2.5] }); await s.ring(c('main table tbody tr:nth-child(1) td:nth-child(7)', { nth: 0 })) }],
        ['「未完備のみ」を押すと、抜けのある行だけが残ります。', async (s) => { await s.look(null); await s.click(t('未完備のみ', { nth: 0, tag: 'main label' }), { ms: 800 }); await s.settle(200) }],
        ['返品の課題は、今の姿だけが書かれていて、目標と差が空です。', async (s) => { await s.ring(c('main table tbody tr', { nth: 0 })) }],
        ['「補完すべきこと」には、次に聞く質問を書いておきます。', async (s) => { await s.look(l('次回ヒアリングで'), 1.5); await s.fill(l('次回ヒアリングで'), '返品は月に何件か。目標の日数は？', 90) }],
        ['抜けは、調べ忘れの合図です。次の聞き取りで、確かめる内容が決まります。', ring(l('次回ヒアリングで'))],
        ['この表は、自動では保存されません。書いたら「保存」を押してください。', async (s) => { await s.look(null); await s.ring(button('保存')); await pause(1200)(s); await s.click(button('保存'), { ms: 700 }); await s.settle(300) }],
      ],
    },
    {
      title: '打ち合わせで使う',
      video: [
        ['この一覧は、打ち合わせの場で、そのまま使えます。', list],
        ['始める前に、「状態」で、まだ残っている課題だけに絞ります。', async (s) => { await s.click(filter(1), { ms: 700 }); await pause(500)(s); await s.click(option('OPEN'), { ms: 600 }); await s.settle(300) }],
        ['優先度で並べ替えて、大事なものから順に、画面に映します。', async (s) => { await s.click(head('優先度'), { ms: 700 }); await s.settle(200) }],
        ['1行ずつ、今の姿に変わりがないかを、担当の人に聞いていきます。', async (s) => { await s.trace([await cell(s, '確認に毎日75分', ASIS), await cell(s, '確認に毎日75分', OWNER)], { ms: 900, stay: 700 }) }],
        ['分かったことは、その場で欄に書き足します。後で写す手間が減ります。', async (s) => { await s.look(await cell(s, '確認に毎日75分', ASIS), 1.6); await s.append(await cell(s, '確認に毎日75分', ASIS), '。月末は25件', 100) }],
        ['担当が空いている行は、その場で名前を決めておくと、動き出しやすくなります。', async (s) => { await s.look(await cell(s, '返品を', OWNER), 1.6); await s.fill(await cell(s, '返品を', OWNER), '佐藤（購買）', 90) }],
        ['終わりに、優先度の高い課題と担当の名前を、読み上げて確かめましょう。', async (s) => { await s.look(null); await s.click(t('フィルタ', { exact: true, nth: 0, tag: 'main div' }), { ms: 400 }); await s.trace([c('main tbody tr:nth-child(1) td:nth-child(5)'), c('main tbody tr:nth-child(1) td:nth-child(6)')], { ms: 500, stay: 500 }) }],
      ],
    },
    {
      title: '控えを残す',
      video: [
        ['書いた内容は、ファイルにも残せます。', list],
        ['「エクスポート」を押すと、今の一覧が、ファイルで手元に保存されます。', async (s) => { await s.look(button('エクスポート'), 1.5); await s.ring(button('エクスポート')); await s.point(button('エクスポート')) }],
        ['「インポート」は、書き出したファイルを読み込む機能です。', async (s) => { await s.ring(button('インポート')); await s.point(button('インポート')) }],
        ['読み込むときに、「追加」か「置換」かを選びます。', async (s) => { await s.trace([button('エクスポート'), button('インポート')], { ms: 700, stay: 500 }) }],
        ['「置換」は、ファイルにない課題を消します。迷ったら「追加」を選びましょう。', ring(button('インポート'))],
        ['隣の「分析」タブでは、どの原因が大きいかを計算できます。', async (s) => { await s.look(null); await s.click(tab('分析'), { ms: 800 }); await s.settle(300) }],
        ['くわしい使い方は、「分析と対応表」の動画で説明しています。', async (s) => { await s.ring(tab('分析')) }],
      ],
    },
    {
      title: '解決した後と、使うコツ',
      video: [
        ['課題が片づいたら、解決済みにします。', list],
        ['行の右端の、緑のチェックを押すと、状態が変わります。', async (s) => { await s.click(await cell(s, '確認に毎日75分', DONE), { ms: 900 }); await s.settle(300); await s.look(await cell(s, '確認に毎日75分', STATE), 1.5); await s.ring(await cell(s, '確認に毎日75分', STATE)) }],
        ['間違えて押したときは、同じ場所のボタンで、元に戻せます。', async (s) => { await s.ring(l('再オープン')); await pause(1200)(s); await s.ring(null); await s.click(l('再オープン'), { ms: 600 }); await s.settle(200); await s.ring(await cell(s, '確認に毎日75分', STATE)) }],
        ['ごみ箱は、行そのものを消します。記録に残すなら、解決済みを選びましょう。', async (s) => { await s.ring(await cell(s, '確認に毎日75分', REMOVE)); await s.point(await cell(s, '確認に毎日75分', REMOVE)) }],
        ['最後に、うまく使うコツを3つ紹介します。', tips(0)],
        ['1つめ。数字を入れて書きます。直した後に、良くなったかを比べられます。', tips(1)],
        ['2つめ。1行に書く課題は、1つだけにします。', tips(2)],
        ['3つめ。解決の方法ではなく、今と目標の差を書きます。', tips(3)],
        ['GAPの説明は、以上です。よく聞く困りごとを1つ、書いてみてください。', async (s) => { await s.hideBoard(); await s.point(button('GAP追加')); await s.ring(button('GAP追加')) }],
      ],
    },
  ],
}
