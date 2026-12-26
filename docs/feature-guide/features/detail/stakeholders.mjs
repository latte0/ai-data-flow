import { button, c, go, l, pause, points, ring, t } from '../dsl.mjs'

const path = '/stakeholder-management'
/** 登録・編集の窓の中の欄。 */
const field = (text) => c(`.fixed.inset-0 [placeholder^="${text}"]`)
const add = t('ステークホルダーを追加', { tag: 'main button', nth: 0 })
const choice = (nth) => c('.fixed.inset-0 select', { nth })
const person = (text) => t(text, { tag: 'main table td', nth: 0 })
const head = (text) => t(text, { tag: 'main table thead th', nth: 0 })
const chart = t('影響度 × 支持度 マトリクス', { tag: 'main h3' })
const duty = t('RACI マトリクス', { tag: 'main h3' })

const uses = points('ステークホルダーの画面を使う場面', ['誰に、何を、いつ伝えるかを決める', '反対しそうな人に、先に話をする', '新しい仕組みを、使えているかを見る'])
const tips = points('うまく使うコツ', ['心配ごとは、本人の言葉のまま書く', '月に1回、支持度を見直す', '話した日と、次にやることを残す'])

/** 見出しを画面の上のほうへ出す。 */
const show = (target, dy) => async (s) => { await s.point(target, { ms: 450 }); await s.scroll(target, dy, 700) }

export default {
  purpose: 'プロジェクトに関わる人と、その考えや担当をまとめます。誰に、いつ、何を話すかを決めるために使います。',
  chapters: [
    {
      title: 'この画面でできること',
      video: [
        ['ステークホルダーマネジメントの使い方を、くわしく説明します。', go(path)],
        ['ステークホルダーとは、プロジェクトに関わる人や、影響を受ける人のことです。', async (s) => { await s.trace([person('高橋 健'), person('中村 浩二'), person('田中 誠')], { ms: 450, stay: 600 }) }],
        ['発注業務の改善なら、購買部の人に加えて、仕入先の担当者も当てはまります。', async (s) => { await s.ring(person('中村 浩二')) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、誰に、何を、いつ伝えるかを決めるときです。', uses(1)],
        ['2つめは、反対しそうな人に、先に話をしたいときです。', uses(2)],
        ['3つめは、新しい仕組みを、みんなが使えているかを見るときです。', uses(3)],
      ],
    },
    {
      title: '一覧の読み方',
      video: [
        ['まず、画面の開き方と、読み方を、順に見ていきましょう。', async (s, ctx) => { await s.open(ctx.base); await s.settle(500) }],
        ['左のメニューの「推進」の中から、いちばん上の項目を開きます。', async (s) => { await s.menu('ステークホルダーマネジメント') }],
        ['お客様や取引先などの外部と、自社の内部に分かれて並んでいます。', async (s) => { await s.trace([t('外部（お客様）', { nth: 0, tag: 'main table td' }), t('内部（自社）', { nth: 0, tag: 'main table td' })], { ms: 500, stay: 900 }) }],
        ['「影響度」は、その人の判断が、プロジェクトをどれだけ左右するかです。', async (s) => { await s.look(head('影響度'), 1.7, { at: [0.5, 5] }); await s.ring(head('影響度')) }],
        ['「支持度」は、賛成してくれているかどうかを表します。', async (s) => { await s.ring(head('支持度')) }],
        ['「報告頻度」は、どのくらいの間隔で、状況を伝えるかです。', async (s) => { await s.ring(head('報告頻度')) }],
        ['右の端の、目の印を押すと、その人に関わることが、まとめて開きます。', async (s) => { await s.look(null); await s.click(l('この人の詳細を見る', { nth: 4 }), { ms: 550 }); await s.settle(300) }],
        ['心配していることや、担当、出席する会議を、話す前に読み返せます。', async (s) => { await s.trace([t('不安・懸念', { nth: 0, tag: '.fixed div, .fixed p, .fixed span' }), t('担当領域（RACI）', { nth: 0, tag: '.fixed div, .fixed p, .fixed span' })], { ms: 500, stay: 1000 }) }],
      ],
    },
    {
      title: '関係者を加える',
      video: [
        ['関係者を加えてみましょう。倉庫の責任者の、小林さんを例にします。', async (s, ctx) => { await s.open(ctx.base + path); await s.has(add, 8000) }],
        ['「ステークホルダーを追加」を押します。', async (s) => { await s.click(add, { ms: 550 }) }],
        ['まず、名前を書き、続けて所属や役職も入れます。', async (s) => { await s.look(field('関心事'), 1.45, { at: [0.5, 0] }); await s.fill(field('氏名'), '小林 直子', 60); await s.fill(field('所属・役職'), '物流部 倉庫長', 40) }],
        ['「関心事」には、その人にとって、何がうまくいけば成功かを書きます。', async (s) => { await s.fill(field('関心事'), '欠品を減らし、急な入荷を無くしたい。', 90) }],
        ['「不安・懸念」には、心配していることを書きます。', async (s) => { await s.fill(field('不安・懸念'), '発注の回数が増えて、荷受けが忙しくならないか。', 60) }],
        ['先に分かっていれば、説明の順番や、話す内容を変えられるからです。', async (s) => { await s.ring(field('不安・懸念')) }],
        ['「影響度」は中、「支持度」は、まだ決めかねているので、中立にします。', async (s) => { await s.ring(null); await s.choose(choice(0), '中'); await s.choose(choice(1), '中立') }],
        ['「保存」を押すと、一覧に加わります。', async (s) => { await s.click(t('保存', { exact: true, tag: '.fixed.inset-0 button' }), { ms: 500 }); await s.look(null); await s.settle(300); await s.ring(person('小林 直子')) }],
        ['ここで足した人は、「背景・目的」の画面にも出ます。どちらで直しても、両方に反映されます。', ring(t('背景・目的', { exact: true, tag: 'aside a' }))],
      ],
    },
    {
      title: '先に話す人を見つける',
      video: [
        ['下の表では、影響の大きさと、賛成の度合いで、全員を並べています。', async (s, ctx) => { await s.open(ctx.base + path); await show(chart, 560)(s) }],
        ['上の段ほど影響が大きく、右へ行くほど、反対の立場です。', async (s) => { await s.trace([t('支持', { exact: true, tag: 'main div', nth: 0 }), t('反対', { exact: true, tag: 'main div', nth: 0 })], { ms: 550, stay: 700 }) }],
        ['先に話したいのは、影響が「高」で、まだ賛成していない人です。', async (s) => { await s.ring(t('渡辺 剛', { tag: 'main .grid button' })) }],
        ['ここでは、取締役の渡辺さんです。費用が増えないかを、心配しています。', async (s) => { await s.look(t('渡辺 剛', { tag: 'main .grid button' }), 1.6); await s.ring(t('渡辺 剛', { tag: 'main .grid button' })) }],
        ['仕入先の中村さんのように、反対の人には、まず理由を聞くことから始めます。', async (s) => { await s.look(null); await s.point(t('中村 浩二', { tag: 'main .grid button' }), { ms: 450 }); await s.ring(t('中村 浩二', { tag: 'main .grid button' })) }],
        ['説明して賛成してもらえたら、カードの右の欄を「支持」に変えます。', async (s) => { await s.ring(null); await s.look(t('渡辺 剛', { tag: 'main .grid button' }), 1.6); await s.choose(c('main select[aria-label="支持度"]', { nth: 2 }), '支持'); await s.settle(300) }],
        ['変えたとたんに保存され、カードも移ります。', async (s) => { await s.look(null); await s.ring(t('渡辺 剛', { tag: 'main .grid button' })) }],
      ],
    },
    {
      title: '担当と責任を決める',
      video: [
        ['その下の表では、仕事ごとに、誰がどこまで関わるかを決めます。', async (s, ctx) => { await s.open(ctx.base + path); await show(duty, 370)(s) }],
        ['マスの文字が、関わり方です。まず、手を動かす人と、最後に責任を持つ人。', async (s) => { await s.look(l('田中 誠 × 発注', { nth: 0 }), 1.35, { at: [0.5, 2] }); await s.trace([l('佐藤 美咲 × 発注', { nth: 0 }), l('田中 誠 × 発注', { nth: 0 })], { ms: 450, stay: 1000 }) }],
        ['続いて、判断の前に相談する人と、結果を知らせる人です。', async (s) => { await s.trace([l('高橋 健 × 調達', { nth: 0 }), l('渡辺 剛 × 調達', { nth: 0 })], { ms: 450, stay: 1000 }) }],
        ['空いているマスは、その仕事には関わらない、という意味です。', async (s) => { await s.trace([l('小林 直子 × 調達', { nth: 0 }), l('小林 直子 × 在庫', { nth: 0 })], { ms: 450, stay: 700 }) }],
        ['マスを押すたびに、この順で切り替わり、そのまま保存されます。', async (s) => { await s.click(l('小林 直子 × 在庫', { nth: 0 }), { ms: 500, after: 500 }); await s.settle(200); await s.click(l('小林 直子 × 在庫', { nth: 0 }), { ms: 300, after: 300 }) }],
        ['左に注意の印がある仕事は、責任を持つ人が、1人に決まっていません。', async (s) => { await s.look(null); await s.ring(l('説明責任(A)が', { nth: 0 })) }],
        ['2人いると、お互いに任せてしまい、判断が止まりやすくなります。', async (s) => { await s.trace([l('説明責任(A)が', { nth: 0 }), l('説明責任(A)が', { nth: 1 })], { ms: 500, stay: 900 }) }],
      ],
    },
    {
      title: '伝え方を決める',
      video: [
        ['上の「関心ごと」では、段階ごとに、誰が何を気にするかをまとめます。', async (s, ctx) => { await s.open(ctx.base + path); await s.click(button('関心ごと'), { ms: 500 }); await s.settle(200) }],
        ['同じ段階でも、現場の人と役員とでは、知りたいことが違います。', async (s) => { await s.trace([t('現場（実務担当）', { nth: 0 }), t('役員（経営層）', { nth: 0 })], { ms: 550, stay: 900 }) }],
        ['現場の人は、自分の仕事が楽になるか。役員は、費用に見合うかを気にします。', async (s) => { await s.trace([c('main table textarea', { nth: 1 }), c('main table textarea', { nth: 3 })], { ms: 550, stay: 1200 }) }],
        ['「会議・報告」では、会議の名前と、出る人を決めます。', async (s) => { await s.click(button('会議・報告'), { ms: 500 }); await s.settle(300); await s.point(t('対象ステークホルダー', { nth: 0, tag: 'main th' }), { ms: 400 }) }],
        ['下の表には、誰に、何を、どのくらいの間隔で報告するかを書きます。', async (s) => { await s.ring(t('報告・連絡カレンダー', { nth: 0 })) }],
        ['どちらの表も、書いて欄の外を押すと、保存されます。', async (s) => { await s.trace([t('報告内容（何を）', { nth: 0 }), t('頻度', { exact: true, nth: 1 })], { ms: 500, stay: 700 }) }],
      ],
    },
    {
      title: '使えているかを見守る',
      video: [
        ['「導入状況」では、新しい仕組みを、誰がどこまで使えているかを見ます。', async (s, ctx) => { await s.open(ctx.base + path); await s.click(button('導入状況'), { ms: 500 }); await s.settle(200) }],
        ['まず「対象システム」で、見たい仕組みを選びます。', async (s) => { await s.choose(c('main label select', { nth: 0 }), '未来ERP'); await s.settle(300) }],
        ['まだ始めていない段階から、使うのが当たり前になる段階まで、6つに分かれます。', async (s) => { await s.trace([l('未着手: '), l('トレーニング済: '), l('定着: ')], { ms: 450, stay: 700 }) }],
        ['「最終接触日」は、その人と最後に話した日です。間が空いた人に気づけます。', async (s) => { await s.look(l('田中 誠 の最終接触日'), 1.6); await s.ring(l('田中 誠 の最終接触日')) }],
        ['進んでいない人は、「阻害要因」に、つまずいている理由を書きます。', async (s) => { await s.look(l('田中 誠 の阻害要因'), 1.6); await s.ring(l('田中 誠 の阻害要因')) }],
        ['隣の「次アクション」に、いつ何をするかを書いておくと、忘れにくくなります。', async (s) => { await s.ring(l('田中 誠 の次アクション')) }],
      ],
    },
    {
      title: 'うまく使うコツ',
      video: [
        ['最後に、うまく使うコツを3つ紹介します。', null],
        ['1つめは、心配ごとを、本人の言葉のまま書くこと。', async (s) => { await tips(0)(s); await tips(1)(s) }],
        ['2つめは、月に1回、支持度を見直すこと。人の考えは、途中で変わります。', tips(2)],
        ['3つめは、話した日と、次にやることを残すこと。', tips(3)],
        ['個人の考えを書く画面なので、見せる相手には気をつけてください。', async (s) => { await s.hideBoard(); await s.point(l('田中 誠 の阻害要因'), { ms: 500 }) }],
        ['ステークホルダーマネジメントの説明は、以上です。まずは、影響のいちばん大きい人を、登録してみてください。', async (s) => { await s.ring(button('ステークホルダー')) }],
      ],
    },
  ],
}
