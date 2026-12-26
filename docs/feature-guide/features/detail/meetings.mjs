import { c, go, l, pause, points, ring, t } from '../dsl.mjs'

const uses = points('会議マスタを使う場面', ['何のための会議かを、関係者でそろえる', '誰がどの会議に出るかを決める', '議事録やリスクの見直しを、会議と結び付ける'])
const tips = points('会議を整えるコツ', ['終わりに決めたいことを、先に書く', '出る人は、決める人と話す人にしぼる', '開かなくなった会議は、休止にする'])

/** 追加・編集の小さな画面。 */
const BOX = '.fixed.inset-0[class*="bg-black"]'
const box = c(`${BOX} > div`)
const field = (label, more) => l(label, { within: BOX, ...more })
const save = t('保存', { exact: true, tag: 'button', within: BOX })
const check = (text) => t(text, { exact: true, tag: 'label span', within: BOX })
const row = (text) => t(text, { exact: true, tag: 'main tbody td:nth-child(2) span' })
const head = (text) => t(text, { tag: 'main thead th', nth: 0 })
const cell = (line, column) => c(`main tbody tr:nth-child(${line}) td:nth-child(${column})`)
const address = t('gserviceaccount.com', { tag: 'code' })

export default {
  purpose: '定期的に開く会議を登録する画面です。目的や出る人の決め方から、休止のしかた、ほかの画面とのつながりまで説明します。',
  chapters: [
    {
      title: '会議マスタでできること',
      video: [
        ['会議マスタの使い方を、くわしく説明します。', go('/meetings')],
        ['会議マスタは、定期的に開く会議を、一覧にしておく画面です。', async (s) => { await s.trace([row('発注DX週次定例'), row('月次ステアリングレビュー')], { ms: 800, stay: 500 }) }],
        ['たとえば、毎週火曜日の打ち合わせや、月に1回の報告会です。', async (s) => { await s.trace([cell(1, 5), cell(2, 5)], { ms: 800, stay: 700 }) }],
        ['1回ごとの議事録は、「実会議」という別の画面に書きます。', async (s) => { await s.point(row('発注DX週次定例'), { ms: 700 }) }],
        ['ここでは、何のために、誰が集まる会議なのかを決めておきます。', async (s) => { await s.trace([cell(1, 3), cell(1, 10)], { ms: 900, stay: 600 }) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、何のための会議なのかを、関係者でそろえるときです。', uses(1)],
        ['2つめは、誰がどの会議に出るのかを決めるときです。', uses(2)],
        ['3つめは、議事録やリスクの見直しを、会議と結び付けるときです。', uses(3)],
      ],
    },
    {
      title: '一覧の読み方',
      video: [
        ['まず、一覧の読み方を見ていきましょう。', async (s, ctx) => { await s.open(ctx.base) }],
        ['左のメニューから「会議マスタ」を開きます。', async (s) => { await s.menu('会議マスタ') }],
        ['1行が、1つの会議です。名前の隣に、何のための会議かが書いてあります。', async (s) => { await s.look(cell(1, 3), 1.6, { at: [0.9, 1.2] }); await s.trace([row('発注DX週次定例'), cell(1, 3)], { ms: 800, stay: 600 }) }],
        ['その右には、頻度、曜日、かかる時間、開く形が並びます。', async (s) => { await s.trace([head('頻度'), head('曜日・時間'), head('所要'), head('形式')], { ms: 450, stay: 350 }) }],
        ['王冠の印が付いているのが、会議を進める人です。', async (s) => { await s.look(cell(1, 9), 1.6, { at: [0.5, 1.2] }); await s.ring(t('高橋 健', { tag: 'main tbody td:nth-child(8) span', nth: 0 })) }],
        ['青い列は、この会議に関わる人です。ステークホルダーの一覧から選びます。', async (s) => { await s.point(cell(1, 10), { ms: 700 }); await s.ring(cell(1, 10)) }],
        ['隣の「対象領域」は、この会議で扱う業務です。', ring(cell(1, 11))],
        ['「開催中」は、いま続けている会議という意味です。', ring(t('開催中', { exact: true, tag: 'main button', nth: 0 }))],
        ['見出しを押すと、その列の順番に並べ替えられます。', async (s) => { await s.look(null); await s.click(head('頻度'), { ms: 400 }); await pause(500)(s); await s.click(head('頻度'), { ms: 100, after: 100 }); await s.click(head('頻度'), { ms: 100, after: 100 }) }],
      ],
    },
    {
      title: '会議を追加する',
      video: [
        ['倉庫の困りごとを聞く会議を、新しく登録してみます。', async (s, ctx) => { await s.open(`${ctx.base}/meetings`); await s.settle(300) }],
        ['「会議体を追加」を押すと、入力する画面が開きます。', async (s) => { await s.click(t('会議体を追加', { nth: 0 }), { ms: 900 }); await s.look(box, 1.25) }],
        ['名前は「倉庫ヒアリング」にします。', async (s) => { await s.fill(field('定例ステアリング'), '倉庫ヒアリング', 140) }],
        ['目的には、何のために集まるのかを、短く書きます。', async (s) => { await s.fill(field('何のための会議か'), '検品と在庫の困りごとを聞く', 100) }],
        ['ゴールには、会議が終わるときに、何が決まっていればよいかを書きます。', async (s) => { await s.fill(field('会議の終わりに'), '次に直す業務を1つ決める', 130) }],
        ['先に決めておくと、話が広がっても、元に戻しやすくなります。', async (s) => { await pause(500)(s); await s.ring(field('会議の終わりに')) }],
        ['頻度は「隔週」、曜日と時間は、木曜の14時と入れます。', async (s) => { await s.fill(field('週次／隔週'), '隔週', 120); await s.fill(field('毎週月曜'), '木曜 14:00', 80) }],
        ['所要時間には、分の数で「45」と入れます。', async (s) => { await s.fill(field('例：60'), '45', 200); await s.ring(field('例：60')) }],
        ['倉庫で直接話を聞くので、形式は「対面」を選びます。', async (s) => { await s.choose(c(`${BOX} select`, { nth: 0 }), '対面'); await s.ring(c(`${BOX} select`, { nth: 0 })) }],
        ['場所の欄には、会議室の名前か、オンライン会議のアドレスを入れます。', async (s) => { await s.fill(field('会議室A'), '第1倉庫の会議室', 130) }],
        ['主催には、会議を進める人を選びます。ここでは佐藤さんです。', async (s) => { await s.choose(c(`${BOX} select`, { nth: 1 }), '佐藤 美咲'); await s.ring(c(`${BOX} select`, { nth: 1 })) }],
        ['議事録を書く人と、最後に決める人の名前も、ここに入れられます。', async (s) => { await s.trace([field('議事録担当'), field('意思決定者')], { ms: 700, stay: 700 }) }],
      ],
    },
    {
      title: '関わる人と業務をつなぐ',
      video: [
        ['続けて、関わる人と、扱う業務を選びます。', null],
        ['下へ進むと、登録してある関係者が並んでいます。', async (s) => { await s.look(box, 1.25); await s.point(check('佐藤 美咲'), { ms: 800 }) }],
        ['出てほしい人に印を付けます。', async (s) => { await s.click(check('佐藤 美咲'), { ms: 300 }); await s.click(check('高橋 健'), { ms: 500 }) }],
        ['その下で、扱う業務の領域を選びます。「検収」と「在庫」です。', async (s) => { await s.click(check('検収'), { ms: 700 }); await s.click(check('在庫'), { ms: 500 }) }],
        ['「アジェンダ雛形」には、毎回話すことの順番を書いておきます。', async (s) => { await s.click(field('前回からの進捗'), { ms: 700 }); await s.type('1. 前回の宿題 2. 困りごと 3. 次に直す業務', 70) }],
        ['会議名だけでも保存できるので、分かる所から埋めれば大丈夫です。', async (s) => { await pause(1500)(s); await s.point(save, { ms: 900 }); await s.ring(save) }],
        ['「保存」を押すと、会議の一覧に、いま入れた内容が加わります。', async (s) => { await s.click(save, { ms: 300 }); await s.look(null); await s.settle(100); await s.ring(row('倉庫ヒアリング')) }],
      ],
    },
    {
      title: '直す、休む、消す',
      video: [
        ['登録した会議の、直し方と、やめ方を説明します。', null],
        ['行を押すと、同じ画面がもう一度開き、内容を直せます。', async (s) => { await s.click(row('倉庫ヒアリング'), { ms: 800 }); await s.look(box, 1.25); await pause(1200)(s) }],
        ['直さずに閉じるときは、「キャンセル」を押します。', async (s) => { await s.click(t('キャンセル', { exact: true, tag: 'button', within: BOX }), { ms: 800 }); await s.look(null) }],
        ['しばらく開かない会議は、「開催中」を押して「休止」に変えます。', async (s) => { await pause(700)(s); await s.click(t('開催中', { exact: true, tag: 'main button', nth: 1 }), { ms: 900 }); await s.ring(t('休止', { exact: true, tag: 'main button' })) }],
        ['行の色が薄くなって、いま動いている会議と見分けられます。', async (s) => { await pause(600)(s); await s.trace([t('休止', { exact: true, tag: 'main button' })], { ms: 500, stay: 800 }) }],
        ['もう一度押すと、「開催中」に戻ります。', async (s) => { await s.click(t('休止', { exact: true, tag: 'main button' }), { ms: 500 }) }],
        ['ごみ箱で会議を消すと、その会議の文書も一緒に消えます。', async (s) => { await s.ring(l('この会議体を削除', { nth: 0 })) }],
        ['元に戻せないので、終わった会議は、消さずに休止にするのがおすすめです。', async (s) => { await pause(900)(s); await s.trace([t('開催中', { exact: true, tag: 'main button', nth: 0 })], { ms: 900 }) }],
      ],
    },
    {
      title: 'ほかの画面とのつながり',
      video: [
        ['登録した会議が、ほかの画面でどう使われるのかを、順番に見てみましょう。', async (s, ctx) => { await s.open(`${ctx.base}/stakeholder-management?tab=meetings`) }],
        ['関係者をまとめる「ステークホルダーマネジメント」にも、同じ会議が並びます。', async (s) => { await s.ring(t('会議体', { exact: true, tag: 'main h3, main h2', nth: 0 })) }],
        ['どちらで直しても、同じ内容に変わります。', async (s) => { await s.point(c('main tbody tr', { nth: 0 }), { dx: 0.2, ms: 700 }) }],
        ['下の表では、誰に、何を、どの会議で報告するかを決めます。', async (s) => { await s.point(t('報告・連絡カレンダー', { nth: 0 }), { ms: 800 }); await s.ring(t('報告・連絡カレンダー', { nth: 0 })) }],
        ['会議マスタに戻って、一覧を右へ動かすと、見直すリスクの列があります。', async (s, ctx) => { await s.open(`${ctx.base}/meetings`) }],
        ['この会議で話し合うリスクが、ここに並びます。', async (s) => { await s.point(cell(1, 12), { ms: 700 }); await s.ring(cell(1, 12)) }],
        ['どの会議で見直すかは、「リスクマネジメント」の画面で決めます。', async (s) => { await s.point(head('レビュー対象リスク'), { ms: 800 }) }],
        ['上の青い枠は、Googleの資料を読み込むときに使います。', async (s, ctx) => { await s.open(`${ctx.base}/meetings`); await s.ring(address) }],
        ['このアドレスを、資料の「共有」の画面で、「閲覧者」として加えます。', async (s) => { await s.point(address, { ms: 600 }); await pause(900)(s); await s.ring(t('アドレスをコピー', { tag: 'main button' })) }],
      ],
    },
    {
      title: '会議を整えるコツ',
      video: [
        ['最後に、会議を整えるコツを3つ紹介します。', null],
        ['1つめは、終わりに何を決めたいのかを、先に書いておくことです。', async (s) => { await tips(0)(s); await tips(1)(s) }],
        ['書くことが見つからない会議は、短くするか、休みにできないかを考えます。', null],
        ['2つめは、出る人を、決める人と、話を聞きたい人にしぼることです。', tips(2)],
        ['3つめは、開かなくなった会議を、そのままにせず、休止にすることです。', tips(3)],
        ['会議マスタの説明は、以上です。まず、毎週の打ち合わせを登録してみてください。', async (s) => { await s.hideBoard(); await s.trace([row('発注DX週次定例'), row('月次ステアリングレビュー')], { ms: 800, stay: 600 }) }],
      ],
    },
  ],
}
