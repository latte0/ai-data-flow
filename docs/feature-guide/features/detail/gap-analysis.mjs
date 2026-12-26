import { button, c, l, pause, points, ring, t } from '../dsl.mjs'

const tab = (text) => t(text, { tag: '[role="tab"]' })
const tool = (text) => t(text, { exact: true, tag: 'main button' })
const table = (nth) => c('main table', { nth })
const row = (nth, line) => c(`main table tbody tr:nth-child(${line})`, { nth })
/** 上の表の、line 行めの、place 番めの入力欄。 */
const field = (line, place) => c(`main table tbody tr:nth-child(${line}) td:nth-child(${place}) input`, { nth: 0 })
const head = (text) => t(text, { nth: 0, tag: 'main th' })
const openTool = (name) => async (s, ctx) => {
  await s.open(`${ctx.base}/gap-items?tab=analysis`)
  await s.settle(500)
  await s.click(tool(name), { ms: 200 })
  await s.settle(300)
  // 画面の準備が終わる前に押すと、切り替わらないことがある
  if (!(await s.has(t(name.replace('80/20', '80/20 '), { tag: 'main h3' }), 800))) await s.click(tool(name), { ms: 200 })
}
/** 点数の表（2つめの表）の、検収の行。 */
async function score(s, selector) {
  await s.find(table(1))
  await s.frame.evaluate((css) => {
    document.querySelectorAll('[data-guide]').forEach((item) => item.removeAttribute('data-guide'))
    const line = [...document.querySelectorAll('main table')[1].querySelectorAll('tbody tr')].find((item) => item.textContent.includes('調達/検収'))
    ;(css ? line?.querySelector(css) : line)?.setAttribute('data-guide', '')
  }, selector)
  return c('[data-guide]')
}

const uses = points('数字で比べる場面', ['原因が多くて、的を絞れない', '打ち手の順番で、意見が割れる', '選んだ理由を、上の人に説明したい'])

export default {
  purpose: '課題や打ち手を、数字で比べて、手をつける順番を決めます。4つの分析と、点数の付け方を説明します。',
  // 見本データは「★★★」「100%」「高」のような文字で入っていて、計算ができない。同じ内容を数字で入れておく。
  prepare: async (ctx) => {
    const put = (key, rows) => ctx.put(`/projects/${ctx.id}/${key}`, { rows: rows.map((item, order) => ({ ...item, order })) })
    await put('analysis-sensitivity', [
      { measure: '在庫データの自動連携（転記廃止）', stars: '5', difficulty: 'MID' },
      { measure: '需要予測による発注案の自動生成', stars: '4', difficulty: 'HIGH' },
      { measure: '発注データの自動送信と台帳への記帳', stars: '4', difficulty: 'MID' },
      { measure: '発注書のダブルチェック体制強化', stars: '2', difficulty: 'MID' },
    ])
    await put('analysis-gap', [
      { metric: '転記が正しい発注の割合', self: '93', benchmark: '98', factor: '', contribution: '-5', hasAction: 'YES' },
      { metric: '数量が正しい発注の割合', self: '96', benchmark: '98', factor: '', contribution: '-2', hasAction: 'YES' },
      { metric: '仕入先が受け取れた割合', self: '98', benchmark: '99', factor: '', contribution: '-1', hasAction: 'NO' },
    ])
    await put('analysis-leak', [
      { stage: '受注見込みの受領', passCount: '100', hypothesis: '営業の見込み精度にばらつき' },
      { stage: '在庫確認・転記', passCount: '95', hypothesis: '手で写すときに、数字を誤っている' },
      { stage: '発注量の算定', passCount: '92', hypothesis: '担当者の判断で過不足が発生' },
      { stage: '発注書の送信・登録', passCount: '90', hypothesis: '二重入力で漏れが発生' },
    ])
    const items = await ctx.get(`/projects/${ctx.id}/gap-items`)
    const idOf = (text) => items.find((item) => item.gapDescription?.includes(text)).id
    await ctx.put(`/projects/${ctx.id}/gap-ledgers`, { rows: [
      { gapId: idOf('転記ミスが月3'), impact: '-7', difficulty: 'MID' },
      { gapId: idOf('二重入力'), impact: '-5', difficulty: 'MID' },
      { gapId: idOf('担当者不在時'), impact: '-3', difficulty: 'HIGH' },
      { gapId: idOf('月末しか'), impact: '-2', difficulty: 'MID' },
      { gapId: idOf('照合に1日30分'), impact: '-3', difficulty: 'MID' },
      { gapId: idOf('見込み精度'), impact: '-1', difficulty: 'HIGH' },
    ] })
  },
  chapters: [
    {
      title: '分析と対応表でできること',
      video: [
        ['GAPの分析と対応表の使い方を、くわしく説明します。', async (s, ctx) => { await s.open(`${ctx.base}/gap-items`) }],
        ['課題がたくさんあると、声の大きい人の意見で、順番が決まりがちです。', async (s) => { await s.trace([c('main tbody tr:nth-child(1) td:nth-child(4)'), c('main tbody tr:nth-child(3) td:nth-child(4)')], { ms: 900, stay: 600 }) }],
        ['この機能を使うと、数字を見ながら、順番を話し合えます。', async (s) => { await s.trace([c('main tbody tr:nth-child(1) td:nth-child(5)'), c('main tbody tr:nth-child(3) td:nth-child(5)')], { ms: 800, stay: 600 }) }],
        ['役に立つのは、原因が多くて、的を絞れないときです。', async (s) => { await uses(0)(s); await uses(1)(s) }],
        ['打ち手の順番で、意見が割れるときにも向いています。', uses(2)],
        ['選んだ理由を、上の人に説明する材料にもなります。', uses(3)],
        ['左のメニューの「GAP」を開いて、「分析」のタブを押します。', async (s) => { await s.hideBoard(); await s.menu('GAP（課題）'); await s.click(tab('分析'), { ms: 700 }); await s.settle(300) }],
        ['道具は4つあります。数字を入れると、その場で計算されます。', async (s) => { await s.trace([tool('80/20分析'), tool('感度分析'), tool('ギャップ分析'), tool('漏れ分析')], { ms: 500, stay: 250 }) }],
      ],
    },
    {
      title: '大きな原因を見つける',
      video: [
        ['いちばん左の道具は、影響の大きい原因を見つけるものです。', openTool('80/20分析')],
        ['小さな原因から直すと、手間のわりに、結果が変わりにくいものです。', async (s) => { await s.trace([field(1, 3), field(4, 3)], { ms: 900, stay: 700 }) }],
        ['例では、発注ミスの原因ごとに、件数と、損をした金額を入れています。', async (s) => { await s.look(table(0), 1.2); await s.ring(table(0)) }],
        ['下の表では、金額の大きい順に並び、割合が足し上げられます。', async (s) => { await s.look(null); await s.scroll(table(0), 500); await s.look(head('累積シェア'), 1.5, { at: [0.5, 3] }); await s.ring(head('累積シェア')) }],
        ['この例では、転記の誤りだけで、全体の半分を超えています。', async (s) => { await s.look(null); await s.ring(row(1, 1)) }],
        ['「ランク」は、大きさの目安です。緑の行から、先に見ていきましょう。', async (s) => { await s.look(head('ランク'), 1.5, { at: [0.5, 3] }); await s.ring(head('ランク')) }],
        ['黄色い帯では、少ない原因で全体の8割を占めるかを、判定しています。', async (s) => { await s.look(t('パレート不成立', { nth: 0, tag: 'main div, main p' }), 1.4); await s.ring(t('パレート不成立', { nth: 0, tag: 'main div, main p' })) }],
        ['当てはまらないときは、1つに絞らず、上から順に手を付けていきます。', async (s) => { await s.look(null); await s.trace([row(1, 1), row(1, 2)], { ms: 800, stay: 700 }) }],
        ['金額を書き換えると、順位もすぐに変わります。', async (s) => { await s.look(null); await s.fill(field(3, 3), '250000', 110); await s.settle(200); await s.ring(row(1, 2)) }],
      ],
    },
    {
      title: '取り組む順番を決める',
      video: [
        ['「感度分析」では、打ち手に点数を付けて、順番を決めます。', openTool('感度分析')],
        ['効果の大きさだけで選ぶと、難しいものから始めてしまいがちです。', async (s) => { await s.trace([field(1, 1), field(2, 1)], { ms: 800, stay: 700 }) }],
        ['利益への影響を、星の数で選びます。5つがいちばん大きい印です。', async (s) => { await s.look(l('★5'), 1.5); await s.ring(head('営業利益への影響')) }],
        ['その隣で、実行の難しさを選びます。', ring(c('main table tbody tr:nth-child(1) button[role="combobox"]', { nth: 0 }))],
        ['星の数を、難しさで割ったものが、点数になります。', async (s) => { await s.look(null); await s.scroll(table(0), 500); await s.look(head('スコア'), 1.5, { at: [0.5, 3] }); await s.ring(head('スコア')) }],
        ['確認の体制づくりは、すぐ始められそうです。難しさを低くしてみます。', async (s) => { await s.look(null); await s.click(c('main table tbody tr:nth-child(4) button[role="combobox"]', { nth: 0 }), { ms: 700 }); await pause(400)(s); await s.click(t('低', { tag: '[role="option"]' }), { ms: 500 }); await s.settle(200) }],
        ['影響は小さくても、簡単な打ち手は、順位が上がります。', async (s) => { await s.ring(t('発注書のダブルチェック', { nth: 0, tag: 'main td' })) }],
        ['影響がまだ分からないものは、星を付けないでおくと、順位から外れます。', async (s) => { await s.ring(null); await s.point(c('main table tbody tr:nth-child(4) button[title="★2"]', { nth: 0 })); await s.ring(c('main table tbody tr:nth-child(4) td:nth-child(2)', { nth: 0 })) }],
      ],
    },
    {
      title: '目標との差を分ける',
      video: [
        ['「ギャップ分析」は、よその会社や、目標の数字と比べる道具です。', openTool('ギャップ分析')],
        ['「自社」に今の数字、「ベンチ」に比べる相手の数字を入れます。', async (s) => { await s.look(field(1, 2), 1.5); await s.ring(head('自社')); await pause(1700)(s); await s.ring(head('ベンチ')) }],
        ['例は、転記や数量が正しい発注の割合です。比べる相手は98、自社は93です。', async (s) => { await s.look(null); await s.ring(row(0, 1)) }],
        ['「寄与」には、その原因が、差のうちどれだけを占めるかを書きます。', async (s) => { await s.look(head('寄与'), 1.5, { at: [0.5, 3] }); await s.ring(head('寄与')) }],
        ['自分たちでは変えられない原因は、打ち手を「なし」にします。', async (s) => { await s.ring(c('main table tbody tr:nth-child(3) button[role="combobox"]', { nth: 0 })) }],
        ['仕入先の都合のように、動かせないものは、分けて考えられます。', async (s) => { await s.look(null); await s.ring(row(0, 3)) }],
        ['緑の枠に、打ち手がある原因だけを足した数が出ます。', async (s) => { await s.look(null); await s.ring(t('埋められるギャップ（', { nth: 0, tag: 'main p' })) }],
        ['差の全部ではなく、この数字を目標にすると、無理のない計画を立てやすくなります。', async (s) => { await s.point(t('埋められるギャップ（', { nth: 0, tag: 'main p' })) }],
      ],
    },
    {
      title: '漏れている段階を探す',
      video: [
        ['「漏れ分析」は、仕事の流れの、どこで減っているかを探します。', openTool('漏れ分析')],
        ['100件の発注が、段階ごとに、正しく何件残ったかを入れています。', async (s) => { await s.look(field(2, 2), 1.4); await s.ring(head('通過数')) }],
        ['前の段階から、いちばん減った所が、赤くなります。', async (s) => { await s.ring(c('main table tbody tr:nth-child(2) td:nth-child(3)', { nth: 0 })) }],
        ['この例では、在庫の数を写す段階です。5件が、ここで漏れています。', async (s) => { await s.trace([field(1, 2), field(2, 2)], { ms: 900, stay: 700 }) }],
        ['「漏れ要因」に、考えられる理由を書いておきます。', async (s) => { await s.look(field(2, 4), 1.4); await s.ring(field(2, 4)) }],
        ['「打ち手として追加」を押すと、課題の一覧に、1行加わります。', async (s) => { await s.look(null); await s.click(t('打ち手として追加', { nth: 0, tag: 'main button' }), { ms: 800 }); await s.settle(400); await s.ring(t('追加済み', { nth: 0, tag: 'main button' })) }],
        ['入れた数字は、自動では残りません。最後に「保存」を押してください。', async (s) => { await s.ring(button('保存')); await pause(900)(s); await s.click(button('保存'), { ms: 700 }); await s.settle(300) }],
      ],
    },
    {
      title: '対応表で点数を比べる',
      video: [
        ['「対応表」のタブでは、課題そのものに点数を付けます。', async (s, ctx) => { await s.open(`${ctx.base}/gap-items?tab=ledger`) }],
        ['上の表は、今の姿、目標、差の3つがそろっているかの確認です。', async (s) => { await s.ring(head('対応表')) }],
        ['下の表で、効果の大きさと難しさから、点数を出します。', async (s) => { await s.ring(null); await s.scroll(table(0), 1200); await s.settle(200); await s.ring(t('優先度スコア', { nth: 0, tag: 'main h3' })) }],
        ['「インパクト」には、月に何件減らせそうかを、マイナスの数で入れます。', async (s) => { await s.look(await score(s, 'input'), 1.5); await s.ring(await score(s, 'input')) }],
        ['点数は、減らせる件数を、難しさで割ったものです。', ring(t('スコア', { exact: true, nth: -1, tag: 'main th' }))],
        ['検収の課題を、簡単にできそうだと見直して、難しさを低くします。', async (s) => { await s.click(await score(s, 'button[role="combobox"]'), { ms: 700 }); await pause(500)(s); await s.click(t('低', { tag: '[role="option"]' }), { ms: 600 }); await s.settle(200) }],
        ['点数が上がって、いちばん上に来ました。', async (s) => { await s.look(await score(s), 1.2); await s.ring(await score(s)) }],
        ['黄色い印は、自分で決めた優先度と、点数が合っていない合図です。', ring(l('主観優先度と客観スコア'))],
        ['印が出たら、優先度を直すか、数字を見直すかを、話し合いましょう。', async (s) => { await s.trace([await score(s, 'td:nth-child(3)'), await score(s, 'td:nth-child(6)')], { ms: 800, stay: 800 }) }],
        ['右端で取り組む時期を選ぶと、「ロードマップ」にも反映されます。', async (s) => { await s.look(await score(s, 'td:nth-child(7)'), 1.5); await s.ring(await score(s, 'td:nth-child(7)')) }],
        ['この表も、書き換えたら「保存」を押してください。', async (s) => { await s.look(null); await s.click(button('保存'), { ms: 800 }); await s.settle(300) }],
      ],
    },
    {
      title: 'うまく使うコツ',
      video: [
        ['最後に、分析をうまく使うコツを、2つ紹介します。', openTool('80/20分析')],
        ['1つめ。数字は、おおよそで始めて、分かったら直していきます。', async (s) => { await s.look(table(0), 1.3); await s.trace([field(1, 2), field(1, 3)], { ms: 700, stay: 700 }) }],
        ['2つめ。点数は目安です。最後は、関係する人と話して決めてください。', async (s) => { await s.look(null); await s.trace([tool('感度分析'), tab('対応表')], { ms: 800, stay: 800 }) }],
        ['GAPの分析と対応表の説明は、以上です。', async (s) => { await s.trace([tool('80/20分析')], { ms: 700, stay: 500 }) }],
        ['まずは、困りごとの原因を3つ並べて、金額を入れてみてください。', async (s) => { await s.ring(table(0)) }],
      ],
    },
  ],
}
