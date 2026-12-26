import { button, c, go, l, pause, points, ring, t } from '../dsl.mjs'

const node = (text) => t(text, { tag: '.react-flow__node' })
const step = (text) => t(text, { exact: true, tag: 'main svg text' })
const menuItem = (text) => t(text, { exact: true, tag: 'aside a' })
/** 「背景・目的」の画面の、まとめの欄。 */
const charter = (name) => c(`main textarea[aria-label="${name}"]`)
const row = (nth) => c('main tbody tr', { nth })
const cell = (nth) => c('main tbody tr:first-child td', { nth })
const bar = (text) => t(text, { tag: 'main span, main div, main p', nth: 0 })
/** 表の右側にある、棒の横の名前。 */
const chart = (text) => t(text, { tag: 'main span, main div, main p', nth: -1 })
/** 「基準 10 → 現在 8 → 目標 2」の並び。 */
const baseline = t('基準 10', { tag: 'main span, main div', nth: 0 })
const tips = points('進め方のコツ', ['1つの業務に絞って始める', '欄をぜんぶ埋めようとしない', '現場の人に見せながら直す'])

/** 図の画面を開いて、図だけを大きく写す。 */
const openFlow = (key) => async (s, ctx) => {
  await s.open(`${ctx.base}/flows/${ctx[key]}`)
  if (await s.has(button('全画面'), 1500)) await s.click(button('全画面'), { ms: 350 })
  await s.settle(300)
}

export default {
  purpose: '今の業務を図にして、なりたい姿との差を見つけ、タスクにするまでを、1つの例で通して見ていきます。',
  chapters: [
    {
      title: '全体の流れをつかむ',
      video: [
        ['Brain Proの全体の流れを、くわしく説明します。', async (s) => { await s.open('/dashboard/guide') }],
        ['Brain Proは、仕事のやり方を良くするプロジェクトを、進めるための道具です。', ring(t('ガイド', { exact: true, tag: 'main h1' }))],
        ['使う順番は、この図のとおりです。左から右へ、5つの段階で進みます。', async (s) => { await s.look(step('GAP抽出'), 1.28); await s.trace([step('現状把握'), step('タスク・推進')], { ms: 700, stay: 250 }) }],
        ['まず、今のやり方と、なりたい姿を、それぞれ図にします。', async (s) => { await s.trace([step('現状把握'), step('あるべき姿')], { ms: 600, stay: 600 }) }],
        ['2つを比べて差を見つけ、なぜ差があるのかを考えます。', async (s) => { await s.trace([step('GAP抽出'), step('課題ツリー')], { ms: 600, stay: 600 }) }],
        ['直し方が決まったら、タスクにして、担当と期限を付けます。', async (s) => { await s.trace([step('タスク・推進')], { ms: 800, stay: 700 }) }],
        ['途中で前に戻ってもかまいません。分かったことを足しながら、進めていきます。', async (s) => { await s.trace([step('課題ツリー'), step('現状把握')], { ms: 900, stay: 900 }) }],
        ['この動画では、食品会社の発注業務を例に、始めから終わりまでを通して見ていきます。', async (s, ctx) => { await s.look(null); await s.open(ctx.base) }],
        ['細かい操作は、画面ごとの動画で説明しています。ここでは、順番と役目をつかんでください。', async (s) => { await s.trace([menuItem('背景・目的'), t('設定の充実度', { tag: 'main h2, main h3, main span, main p', nth: 0 })], { ms: 900, stay: 900 }) }],
      ],
    },
    {
      title: 'なぜ始めるのかを決める',
      video: [
        ['最初に決めるのは、なぜ始めるのかです。', null],
        ['左のメニューの「背景・目的」を開きます。どのプロジェクトも、ここから始めます。', async (s) => { await s.menu('背景・目的') }],
        ['この会社では、発注のミスが、月に10件起きていました。', async (s) => { await s.look(charter('背景のまとめ'), 1.9); await s.point(charter('背景のまとめ'), { dx: 0.35, dy: 0.42, ms: 900 }) }],
        ['在庫の数を書き写し、FAXで送る、という手作業が続いているためです。', async (s) => { await s.point(charter('背景のまとめ'), { dx: 0.3, dy: 0.2, ms: 700 }); await s.point(charter('背景のまとめ'), { dx: 0.75, dy: 0.22, ms: 1300 }) }],
        ['目的は、ミスを月に2件以下へ減らすことと、発注の手間を4割減らすことです。', async (s) => { await s.look(null); await s.look(charter('目的のまとめ'), 1.9); await s.ring(charter('目的のまとめ')) }],
        ['うまくいったかどうかを、何で確かめるのかも、先に決めておきます。', async (s) => { await s.look(null); await s.look(charter('成功基準のまとめ'), 1.9); await s.ring(charter('成功基準のまとめ')) }],
        ['関係する人が集まったら、最初にこの画面を一緒に読むと、話がそろいます。', async (s) => { await s.look(null); await s.ring(t('背景・目的', { tag: 'main h1' })) }],
        ['ここが決まっていると、後で「どちらを先にするか」と迷ったときに、選びやすくなります。', async (s) => { await s.trace([charter('目的のまとめ'), charter('成功基準のまとめ')], { ms: 800, stay: 900 }) }],
      ],
    },
    {
      title: '今の業務を図にする',
      video: [
        ['次に、今の業務を、1枚の図にします。「業務フロー」という画面を使います。', openFlow('asis')],
        ['画面では「ASIS」と呼びます。今のやり方、という意味です。', ring(t('発注業務（現状）'))],
        ['横の帯が担当、四角が作業です。左から右へ、順番に進みます。', async (s) => { await s.trace([node('購買部'), node('開始'), node('完了')], { ms: 600, stay: 300 }) }],
        ['営業部が、注文の見込みを伝えます。購買部は、在庫の数を目で確かめます。', async (s) => { await s.look(node('在庫数を目視確認'), 2, { at: [0.3, 0] }); await s.trace([node('受注見込みを連絡'), node('在庫数を目視確認')], { ms: 700, stay: 800 }) }],
        ['その数をExcelに書き写して、発注する量を計算します。', async (s) => { await s.look(node('発注量をExcelで算定'), 2); await s.ring(node('発注量をExcelで算定')) }],
        ['上司が承認したら、発注書をFAXで送り、同じ内容をもう一度、手で入力します。', async (s) => { await s.look(node('発注書をFAXで送信'), 2, { at: [0.5, 1] }); await s.trace([node('上長承認'), node('発注書をFAXで送信'), node('発注実績を手入力')], { ms: 600, stay: 400 }) }],
        ['付箋は、聞き取った困りごとです。数え間違いが、月に3件から5件あるそうです。', async (s) => { await s.look(node('在庫数を目視確認'), 2.2, { at: [0.5, 1.5] }) }],
        ['困りごとの大きさが分かる数字を聞けたら、一緒に残しておきます。', async (s) => { await s.trace([node('在庫数を目視確認')], { ms: 900, stay: 900 }) }],
        ['文章で読むと見過ごしてしまう無駄が、図にすると、目で追えるようになります。', async (s) => { await s.look(null); await s.trace([node('在庫数を目視確認'), node('発注量をExcelで算定'), node('発注書をFAXで送信')], { ms: 700, stay: 600 }) }],
        ['描いたら、現場の人に見せて、違う所を直してもらいましょう。', async (s) => { await s.ring(t('発注業務（現状）')) }],
      ],
    },
    {
      title: 'なりたい姿を図にする',
      video: [
        ['続いて、なりたい姿を、別の図に描きます。使うのは、同じ「業務フロー」の画面です。', openFlow('tobe')],
        ['画面では「TOBE」と呼びます。あるべき姿、という意味です。', ring(t('発注業務（あるべき）'))],
        ['営業部は、見込みを、新しいシステムにそのまま入力します。', async (s) => { await s.look(node('受注見込みを未来ERPへ入力'), 1.9, { at: [0.5, 1] }); await s.ring(node('受注見込みを未来ERPへ入力')) }],
        ['すると、システムが必要な量を見積もり、発注の案を作ります。', async (s) => { await s.look(node('需要予測・発注案を自動算出'), 1.9); await s.ring(node('需要予測・発注案を自動算出')) }],
        ['人の仕事は、その案を確かめて、承認することです。', async (s) => { await s.look(node('発注案を確認・承認'), 1.9); await s.ring(node('発注案を確認・承認')) }],
        ['承認が済むと、発注の内容が、仕入先へデータで送られます。', async (s) => { await s.look(node('発注データをEDIで自動送信'), 1.9); await s.ring(node('発注データをEDIで自動送信')) }],
        ['先に理想を描くのは、今のやり方に引きずられないようにするためです。', async (s) => { await s.look(null); await s.trace([node('開始'), node('発注案を確認・承認'), node('完了')], { ms: 600, stay: 250 }) }],
        ['この図があると、システムを作る人にも、頼みたいことが伝わりやすくなります。', async (s) => { await s.trace([node('需要予測・発注案を自動算出'), node('発注データをEDIで自動送信')], { ms: 800, stay: 800 }) }],
        ['本当にできるかどうかは、システムの担当者と一緒に確かめてください。', async (s) => { await s.trace([node('未来ERP')], { ms: 800, stay: 700 }) }],
      ],
    },
    {
      title: '2つの図を比べる',
      video: [
        ['2つの図がそろったら、並べて比べます。違う所が、直す所の候補です。', async (s, ctx) => { await s.open(`${ctx.base}/flows/compare?asis=${ctx.asis}`); await s.settle(400) }],
        ['上が今の流れ、下がこれからの流れです。', async (s) => { await s.ring(c('main .react-flow', { nth: 0 })); await pause(1500)(s); await s.ring(c('main .react-flow', { nth: 1 })) }],
        ['上の図にあった、目で数えて書き写す作業が、下の図にはありません。', async (s) => { await s.look(c('main .react-flow', { nth: 0 }), 1.7, { at: [0.35, 0.5] }); await s.ring(node('在庫数を目視確認')) }],
        ['FAXで送る作業と、もう一度入力する作業も、無くなっています。', async (s) => { await s.look(null); await s.look(node('発注書をFAXで送信'), 1.8, { at: [0.5, 2] }); await s.ring(node('発注書をFAXで送信')); await pause(800)(s); await s.ring(node('発注実績を手入力')) }],
        ['一方で、承認は残ります。最後に決めるのは、人だからです。', async (s) => { await s.look(null); await s.look(node('発注案を確認・承認'), 1.8); await s.ring(node('発注案を確認・承認')) }],
        ['仕事の変わる担当の人には、早めに見せて、意見を聞いておきます。', async (s) => { await s.trace([node('発注案を確認・承認')], { ms: 900, stay: 900 }) }],
        ['無くなる作業、残る作業、新しく増える作業。この3つに分けて話すと、整理しやすくなります。', async (s) => { await s.look(null); await s.trace([c('main .react-flow', { nth: 0 }), c('main .react-flow', { nth: 1 })], { ms: 700, stay: 700 }) }],
      ],
    },
    {
      title: '差を「GAP」に書き出す',
      video: [
        ['見つけた差を、1つずつ書き出します。', go('/gap-items')],
        ['「GAP」の画面です。GAPは、今の姿と、なりたい姿との差のことです。', ring(t('GAP（課題一覧）', { tag: 'main h1' }))],
        ['1行に、差を1つ書きます。左に今の姿、その隣に、なりたい姿を並べます。', async (s) => { await s.look(row(0), 1.5, { at: [0.3, 0.5] }); await s.trace([cell(1), cell(2)], { ms: 600, stay: 700 }) }],
        ['1行めは在庫です。目で確かめるやり方を、夜の間に自動で取り込む形へ変えます。', async (s) => { await s.trace([cell(1), cell(2)], { ms: 800, stay: 1200 }) }],
        ['黄色い欄には、その差のせいで何が起きているのかを書きます。', ring(cell(3))],
        ['転記ミス、つまり書き写しの間違いが、発注のミスの、いちばんの原因とされています。', ring(cell(3))],
        ['困りごとは、できれば数字で書きます。大きさが分かると、順番を決めやすくなります。', async (s) => { await s.point(cell(3), { dx: 0.5, dy: 0.2, ms: 900 }) }],
        ['優先度と担当も決めます。全部を一度には進められないからです。', async (s) => { await s.look(row(0), 1.5, { at: [0.7, 0.5] }); await s.trace([cell(4), cell(5)], { ms: 500, stay: 500 }) }],
        ['やらないと決めた差は、消さずに「スコープ外」にして残します。', async (s) => { await s.look(null); await s.ring(t('スコープ外のみ', { exact: true, tag: 'main button' })) }],
        ['何を見送ったのかが残るので、後から、同じ話を繰り返さずに済みます。', async (s) => { await s.click(t('スコープ外のみ', { exact: true, tag: 'main button' }), { ms: 800 }) }],
      ],
    },
    {
      title: '「課題ツリー」で原因を掘る',
      video: [
        ['直し方を決める前に、本当の原因を確かめます。思い込みで動かないためです。', async (s, ctx) => { await s.open(`${ctx.base}/issue-trees/${ctx.tree}`); await s.click(button('全画面'), { ms: 350 }); await s.settle(300) }],
        ['「課題ツリー」は、1つの問いを、枝分かれさせて考える画面です。', async (s) => { await s.look(node('なぜ発注ミスが月10件'), 2); await s.ring(node('なぜ発注ミスが月10件')) }],
        ['問いは「なぜ発注ミスが、月に10件も起きるのか」です。', ring(node('なぜ発注ミスが月10件'))],
        ['右へ進むと、仮説があります。まだ確かめていない予想のことです。', async (s) => { await s.look(node('在庫数の目視転記で数字を誤っている'), 2); await s.ring(node('在庫数の目視転記で数字を誤っている')) }],
        ['書き写すときに間違えているのでは、と予想して、3か月分の記録を調べました。', async (s) => { await s.look(node('直近3ヶ月の発注ミス31件'), 2); await s.ring(node('直近3ヶ月の発注ミス31件')) }],
        ['31件のうち、20件が書き写しのミスでした。主な原因だと分かりました。', async (s) => { await s.look(node('31件中20件'), 2); await s.ring(node('31件中20件')) }],
        ['調べた件数まで書いておくと、会議で根拠を聞かれたときに、すぐに答えられます。', async (s) => { await s.trace([node('31件中20件')], { ms: 900, stay: 900 }) }],
        ['FAXの届き漏れは、2件だけでした。外れた予想も、大事な結果です。', async (s) => { await s.look(node('未達は31件中2件'), 2); await s.ring(node('未達は31件中2件')) }],
        ['原因が分かったので、直し方を選びます。書き写す作業そのものを、無くす案です。', async (s) => { await s.look(node('転記作業そのものを廃止する'), 2); await s.ring(node('転記作業そのものを廃止する')) }],
        ['二人で確かめる案は、保留にしました。手間が増えて、原因は残るからです。', async (s) => { await s.look(node('ダブルチェック体制'), 2); await s.ring(node('ダブルチェック体制')) }],
        ['思いつきで決めず、確かめてから選ぶ。その道筋を、ここに残します。', async (s) => { await s.look(null); await s.trace([node('なぜ発注ミスが月10件'), node('31件中20件')], { ms: 900, stay: 700 }) }],
      ],
    },
    {
      title: '始める順番を決める',
      video: [
        ['直し方が決まったら、始める順番を考えます。', go('/roadmap')],
        ['「ロードマップ」では、直し方のカードを、時期ごとの列に置きます。', async (s) => { await s.trace([t('3ヶ月以内', { tag: 'main span, main h3, main div', nth: 0 }), t('1年以内', { tag: 'main span, main h3, main div', nth: 0 }), t('3年以内', { tag: 'main span, main h3, main div', nth: 0 })], { ms: 600, stay: 500 }) }],
        ['すぐに始められるものと、時間のかかるものを、分けて考えるためです。', async (s) => { await s.look(t('3ヶ月以内', { tag: 'main span, main h3, main div', nth: 0 }), 1.7, { at: [1, 2] }) }],
        ['カードには、効果や費用の大きさと、費用を取り戻すまでの期間が出ています。', ring(t('回収: 6ヶ月', { tag: 'main span, main div' }))],
        ['「GAP」の数も出ています。どの差を埋めるための直し方なのかを、たどれます。', ring(t('GAP 5件', { tag: 'main button, main span, main a', nth: 0 }))],
        ['小さく始めて、結果を見せられるものを先に置くと、協力を得やすくなります。', async (s) => { await s.look(null); await s.ring(t('3ヶ月以内', { tag: 'main span, main h3, main div', nth: 0 })) }],
      ],
    },
    {
      title: 'タスクにして進める',
      video: [
        ['順番が決まったら、毎日の仕事に分けます。小さく分けるほど、進み具合が分かりやすくなります。', async (s, ctx) => { await s.open(`${ctx.base}/tasks/gantt`); await s.settle(); await s.click(t('月', { exact: true, tag: 'main button' }), { ms: 300 }); await s.settle(300) }],
        ['ガントチャートの画面です。1行が1つのタスク、棒の長さが、かける期間です。', async (s) => { await s.trace([bar('要件定義書の作成'), bar('発注業務の並行運用')], { ms: 900, stay: 700 }) }],
        ['1つ1つに、担当と期限を付けます。誰の仕事なのかを、はっきりさせるためです。', async (s) => { await s.look(bar('要件定義書の作成'), 1.6, { at: [1, 0.5] }); await s.ring(bar('要件定義書の作成')) }],
        ['先に終わらせる仕事と、その後の仕事は、線でつなげます。', async (s) => { await s.look(null); await s.look(chart('GAP分析と課題の優先順位付け'), 1.8, { at: [0, 1.5] }); await s.trace([chart('GAP分析と課題の優先順位付け')], { ms: 700, stay: 400 }) }],
        ['進み具合も入れておきます。棒の色の濃い所が、終わった分です。', async (s) => { await s.trace([chart('要件定義書の作成')], { ms: 900, stay: 700 }) }],
        ['順番がおかしい所は、「日程の矛盾」として、上に件数が出ます。', async (s) => { await s.look(null); await s.ring(t('日程の矛盾', { tag: 'main span, main button, main div', nth: 0 })) }],
        ['週に1回、この画面を見ながら話すと、遅れに早く気づけます。', async (s) => { await s.ring(t('終了予定', { tag: 'main span, main div', nth: 0 })) }],
      ],
    },
    {
      title: '数字で効果を確かめる',
      video: [
        ['タスクが進んできたら、効果を確かめます。', go('/business-kpi')],
        ['「業務KPI」の画面です。KPIは、うまくいっているかを測る数字のことです。', ring(t('業務KPI', { tag: 'main h1' }))],
        ['発注ミスは、10件から8件に減りました。目標は2件なので、まだ途中です。', async (s) => { await s.look(baseline, 1.8); await s.ring(baseline) }],
        ['元の数字は、始める前に測っておきます。後からでは、比べられなくなるからです。', ring(t('発注ミス件数', { nth: 0 }))],
        ['思ったほど減らないときは、「課題ツリー」に戻って、原因を考え直します。', async (s) => { await s.look(null); await s.scroll('aside nav', 1100, 900); await s.ring(menuItem('課題ツリー')) }],
        ['1回で終わりにせず、図を直し、差を見つけて、また進めていきます。', async (s) => { await s.scroll('aside nav', -500, 900) }],
      ],
    },
    {
      title: '進め方のコツ',
      video: [
        ['最後に、進め方のコツです。', null],
        ['気をつけたいことは、3つあります。', tips(0)],
        ['1つめ。広げすぎないように、1つの業務に絞って始めます。', tips(1)],
        ['2つめ。欄をぜんぶ埋めようとせず、必要な所から使います。', tips(2)],
        ['3つめ。仕上がるのを待たずに、途中で現場の人に見せて直します。', tips(3)],
        ['会議の記録や、関係する人、心配ごとも、同じプロジェクトの中に残せます。', async (s, ctx) => { await s.hideBoard(); await s.open(`${ctx.base}/stakeholder-management`) }],
        ['AIに下書きを頼める画面もあります。出てきた内容は、人が確かめてから使ってください。', async (s, ctx) => { await s.open(`${ctx.base}/flows/${ctx.asis}`); await s.ring(t('AIで生成', { tag: 'main button' })) }],
        ['全体の流れの説明は、以上です。次は「背景・目的」を開いて、3行だけ書いてみてください。', async (s) => { await s.ring(menuItem('背景・目的')) }],
      ],
    },
  ],
}
