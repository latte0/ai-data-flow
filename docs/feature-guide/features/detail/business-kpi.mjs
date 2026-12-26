import { c, dialogButton, l, pause, points, ring, t } from '../dsl.mjs'

const name = (text) => t(text, { nth: 0 })
const add = t('手動で追加', { tag: 'main button' })
const list = (s, ctx) => s.open(`${ctx.base}/business-kpi`)
/** 編集の画面の数字の欄。0: 基準値、1: 現在値、2: 目標値。 */
const number = (nth) => c('[role="dialog"] input[type="number"]', { nth })
const select = (nth) => c('[role="dialog"] select', { nth })
/** 欄を押して、手早く書く（短い文の間に収める）。 */
async function put(s, target, text, delay = 45) {
  await s.click(target, { ms: 300, after: 80 })
  await s.frame.evaluate(() => document.activeElement?.select?.())
  await s.type(text, delay)
}
/** 名前が text の指標の枠の中から、印を付けて探す。 */
async function inCard(s, text, wanted) {
  await s.find(name(text))
  await s.frame.evaluate((title, part) => {
    document.querySelectorAll('[data-guide]').forEach((item) => item.removeAttribute('data-guide'))
    const leaf = [...document.querySelectorAll('main *')].find((item) => item.children.length === 0 && item.textContent.trim() === title)
    let box = leaf
    while (box && !box.textContent.includes('基準')) box = box.parentElement
    const hit = [...box.querySelectorAll('*')].filter((item) => item.textContent.replace(/\s+/g, '').includes(part) || item.getAttribute('title')?.includes(part)).pop()
    hit?.setAttribute('data-guide', '')
  }, text, wanted)
  return c('[data-guide]')
}

const uses = points('業務KPIを使う場面', ['改善の前に、目標の数字を決める', '毎月、進み具合を確かめる', '効果があったかを、数字で報告する'])

export default {
  purpose: '仕事がよくなったかを確かめる数字を決めて、進み具合を見ます。よい数字の選び方から、毎月の更新まで説明します。',
  chapters: [
    {
      title: '業務KPIでできること',
      video: [
        ['業務KPIの使い方を、くわしく説明します。', async (s, ctx) => { await s.open(ctx.base) }],
        ['左のメニューから「業務KPI」を開きます。', async (s) => { await s.menu('業務KPI') }],
        ['KPIは、目標に近づいているかを確かめるための数字です。', async (s) => { await s.ring(name('発注ミス件数')) }],
        ['間違いの件数や、仕事にかかる時間などが、よく使われます。', async (s) => { await s.trace([name('発注ミス件数'), name('発注関連工数')], { ms: 700, stay: 600 }) }],
        ['「前より楽になった気がする」だけでは、続けるかどうかを決めにくいものです。', async (s) => { await s.trace([name('発注ミス件数'), name('発注関連工数'), name('欠品率')], { ms: 700, stay: 600 }) }],
        ['先に数字を決めておくと、改善の前と後を、同じものさしで比べられます。', async (s) => { await s.trace([await inCard(s, '発注ミス件数', '基準10')], { ms: 800, stay: 1200 }) }],
        ['使うのは、改善の前に、目標の数字を決めるときです。', async (s) => { await uses(0)(s); await uses(1)(s) }],
        ['始めた後は、毎月の進み具合を確かめるのに使います。', uses(2)],
        ['効果があったかを、数字で報告するときにも役立ちます。', uses(3)],
      ],
    },
    {
      title: '一覧の読み方',
      video: [
        ['まず、登録済みの指標を読んでみましょう。', list],
        ['1つの枠が、1つの指標です。これは、発注ミスの件数です。', async (s) => { await s.look(name('発注ミス件数'), 1.2); await s.ring(name('発注ミス件数')) }],
        ['名前の下には、何をどう数えるかが書いてあります。', async (s) => { await s.ring(t('当月に発生した', { nth: 0 })) }],
        ['「基準」は、改善を始める前の数字で、月に10件でした。', async (s) => { await s.look(await inCard(s, '発注ミス件数', '基準10'), 1.8); await s.ring(await inCard(s, '発注ミス件数', '基準10')) }],
        ['今は8件で、目標は2件です。', async (s) => { await s.trace([await inCard(s, '発注ミス件数', '基準10')], { ms: 600, stay: 900 }) }],
        ['横の棒は、目標までの道のりを、どこまで進んだかを表します。', async (s) => { await s.ring(await inCard(s, '発注ミス件数', '25%')) }],
        ['黄色い棒は、まだ半分に届いていないという意味です。', async (s) => { await s.trace([await inCard(s, '発注ミス件数', '25%')], { ms: 600, stay: 900 }) }],
        ['右端では、数える間隔と、責任を持つ部署が分かります。', async (s) => { await s.look(t('購買部', { nth: 0 }), 1.7, { at: [0, 2] }); await s.ring(t('購買部', { nth: 0 })) }],
        ['下の青い印は、どの業務フローの数字かを示しています。', async (s) => { await s.look(t('発注業務（あるべき）', { nth: 0 }), 1.7); await s.ring(t('発注業務（あるべき）', { nth: 0 })) }],
      ],
    },
    {
      title: '指標を追加する',
      video: [
        ['では、新しい指標を作ってみます。', list],
        ['「手動で追加」を押すと、入力の画面が開きます。', async (s) => { await s.click(add, { ms: 700 }); await s.settle(100) }],
        ['例として、納期が遅れた割合を、名前の欄に入れてみましょう。', async (s) => { await s.look(l('KPI名'), 1.5); await put(s, l('KPI名'), '納期の遅れ率', 90) }],
        ['「TOBE業務フロー」を選ぶと、どの仕事の数字かが、一覧でも分かります。', async (s) => { await s.choose(select(2), '発注業務') }],
        ['「説明」には、なぜこの数字を見るのかを書きます。', async (s) => { await s.look(l('このKPIで何を測り'), 1.5); await put(s, l('このKPIで何を測り'), '遅れが減れば、欠品と緊急の発注を防げる') }],
        ['「定義」には、計算のしかたを、式の形で書いておきます。', async (s) => { await s.look(l('例: 欠品率'), 1.5); await put(s, l('例: 欠品率'), '遅れて届いた発注の数 ÷ 発注の数 × 100', 40) }],
        ['ここがあいまいだと、数える人によって、違う数字になってしまいます。', async (s) => { await s.ring(l('例: 欠品率')); await pause(1200)(s); await s.fill(l('%・件・秒'), '%', 60) }],
        ['続けて、始める前の数字と、今の数字を入れます。', async (s) => { await s.look(number(1), 1.6); await put(s, number(0), '12'); await put(s, number(1), '12') }],
        ['目標は、5パーセントにしました。', async (s) => { await put(s, number(2), '5', 90) }],
        ['遅れは少ないほうがよいので、向きは「減らす」を選びます。', async (s) => { await s.choose(select(5), '減らす') }],
        ['目標が高すぎると、あきらめにつながります。届きそうな所から始めましょう。', async (s) => { await s.ring(number(2)) }],
        ['「測定方法」には、数字をどこから取るかを残します。', async (s) => { await s.look(l('例: 受発注システムの欠品ログ'), 1.5); await put(s, l('例: 受発注システムの欠品ログ'), '発注台帳の納期と、入荷日を比べる') }],
        ['「責任者ロール」では、この数字を見る役割の人を選びます。', async (s) => { await s.look(null); await s.choose(select(4), '購買部') }],
        ['集めるのに手間がかかる数字は、続きにくいので、避けたほうが安心です。', async (s) => { await s.ring(l('例: 受発注システムの欠品ログ')) }],
      ],
    },
    {
      title: 'よい指標かを確かめる',
      video: [
        ['保存する前に、よい指標かどうかを、点数で確かめます。', null],
        ['「SMART」は、よい目標の条件を、5つにまとめた考え方です。', async (s) => { await s.look(number(5), 1.6); await s.ring(t('SMART採点', { nth: 0 })) }],
        ['具体的か、数えられるか、手が届くかの3つを、まず見ます。', async (s) => { await s.ring(null); await put(s, number(3), '4'); await put(s, number(4), '5'); await put(s, number(5), '4') }],
        ['残りは、仕事の目的に合うかと、期限が決まっているかです。', async (s) => { await put(s, number(6), '5'); await pause(300)(s); await put(s, number(7), '2') }],
        ['点が低い所は、直したほうがよい目印になります。', async (s) => { await s.trace([number(6), number(7)], { ms: 600, stay: 500 }) }],
        ['4点以上は緑、3点は黄色、それより低いと赤で、一覧に出ます。', async (s) => { await s.ring(number(7)) }],
        ['期限を決めていないので、低い点にしました。「講評」に理由を書きます。', async (s) => { await s.look(l('SMART観点での講評'), 1.5); await s.fill(l('SMART観点での講評'), 'いつまでに5%にするかを決める', 80) }],
        ['「作成」を押すと、一覧に加わります。', async (s) => { await s.look(null); await s.click(dialogButton('作成'), { ms: 800 }); await s.settle(400); await s.ring(name('納期の遅れ率')) }],
      ],
    },
    {
      title: '採用して、使い始める',
      video: [
        ['作ったばかりの指標は、「下書き」です。', list],
        ['この間に、計算のしかたや目標を見直しておきましょう。', async (s) => { await s.ring(name('納期の遅れ率')) }],
        ['関係する人と中身を確かめてから、「採用」を押します。', async (s) => { await s.ring(t('採用', { exact: true, nth: 0, tag: 'main button' })); await pause(1500)(s); await s.ring(null); await s.click(t('採用', { exact: true, nth: 0, tag: 'main button' }), { ms: 700 }); await s.settle(300) }],
        ['表示が「運用中」に変わりました。', async (s) => { await s.look(name('納期の遅れ率'), 1.6, { at: [0.12, 1] }); await s.ring(await inCard(s, '納期の遅れ率', '運用中')) }],
        ['使い始めてから計算のしかたを変えると、前の数字と比べられなくなります。', async (s) => { await s.look(null); await s.trace([name('納期の遅れ率')], { ms: 700, stay: 1000 }) }],
        ['使わなくなった指標は、箱の印を押して、しまっておけます。', async (s) => { await s.look(null); await s.ring(l('アーカイブする')); await s.point(l('アーカイブする')) }],
        ['ごみ箱を押すと、指標が消えてしまいます。記録を残すなら、箱の印を使いましょう。', async (s) => { await s.look(l('削除'), 1.6); await s.ring(l('削除')) }],
      ],
    },
    {
      title: '毎月の数字を更新する',
      video: [
        ['月に1度など、決めた間隔で、今の数字を書き換えます。', list],
        ['指標を押して、編集の画面を開きます。', async (s) => { await s.click(name('発注ミス件数'), { ms: 800 }); await s.settle(300) }],
        ['「現在値」を、今月の6件に直します。', async (s) => { await s.look(number(1), 1.5); await put(s, number(1), '6', 150) }],
        ['直したら、「保存」を押してください。', async (s) => { await s.look(null); await s.click(dialogButton('保存'), { ms: 500 }); await s.settle(200) }],
        ['半分まで進んだので、棒が伸びて、色も変わりました。', async (s) => { await s.look(name('発注ミス件数'), 1.6, { at: [0.12, 2] }); await s.ring(await inCard(s, '発注ミス件数', '50%')) }],
        ['半分に届くと青、目標に届くと緑になります。', async (s) => { await s.trace([await inCard(s, '発注ミス件数', '50%')], { ms: 600, stay: 900 }) }],
        ['前の数字は、上書きされて残りません。', async (s) => { await s.trace([await inCard(s, '発注ミス件数', '基準10')], { ms: 700, stay: 700 }) }],
        ['月ごとの動きを残したいときは、書き換える前に「エクスポート」しておきます。', async (s) => { await s.look(null); await s.ring(t('エクスポート', { nth: 0, tag: 'main button' })); await s.point(t('エクスポート', { nth: 0, tag: 'main button' })) }],
      ],
    },
    {
      title: 'うまく使うコツ',
      video: [
        ['うまく使うコツを、2つ紹介します。', list],
        ['1つめ。指標は、3つくらいまでに絞ります。多いと、見なくなりがちです。', async (s) => { await s.trace([name('発注ミス件数'), name('発注関連工数'), name('欠品率')], { ms: 600, stay: 500 }) }],
        ['一覧を開いたときに、ひと目で分かる数にしておくと、話し合いも短く済みます。', async (s) => { await s.ring(name('発注ミス件数')) }],
        ['2つめ。数字が動かないときは、目標より先に、やり方を見直します。', async (s) => { await s.ring(await inCard(s, '欠品率', '13%')) }],
        ['動いたときも、なぜ良くなったのかを話すと、次の改善につなげやすくなります。', async (s) => { await s.ring(await inCard(s, '発注ミス件数', '50%')) }],
        ['業務KPIの説明は、以上です。', async (s) => { await s.trace([t('業務KPI', { exact: true, tag: 'main h1' })], { ms: 700, stay: 400 }) }],
        ['まずは、今すぐ数えられる数字を1つ、登録してみてください。', async (s) => { await s.point(add); await s.ring(add) }],
      ],
    },
  ],
}
