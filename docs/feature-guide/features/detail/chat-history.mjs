import { button, c, go, l, pause, points, ring, t } from '../dsl.mjs'

const uses = points('チャット履歴を使う場面', ['決まったことの、いきさつを確かめる', '現場から届いた困りごとを拾う', '会議の前に、最近のやりとりを見直す'])
const word = l('受信履歴を検索')
const item = (text) => l(text, { tag: 'main button' })
const detail = c('main aside')

/** 検索の欄を入れ替えて、探す。 */
const search = (text, delay) => async (s) => {
  await s.fill(word, '', delay)
  await s.press('Backspace')
  await s.type(text, delay)
  await s.click(button('検索'), { ms: 450 })
  await s.settle(200)
}

export default {
  purpose: '仕事で使っているチャットの会話を、1か所で探して読み返せます。探し方と、前後の会話の読み方を説明します。',
  chapters: [
    {
      title: 'チャット履歴でできること',
      video: [
        ['チャット履歴の使い方を、くわしく説明します。', go('/knowledge/chat-history')],
        ['チャット履歴は、チャットで交わした会話を、まとめて読み返す画面です。', ring(t('チャット履歴', { tag: 'main h1' }))],
        ['Slackの会話も、LINEの会話も、同じ一覧に新しい順で並びます。', async (s) => { await s.trace([t('LINE · 倉庫グループ', { tag: 'main span' }), t('Slack · 発注DX 進行', { tag: 'main span', nth: 0 })], { ms: 900, stay: 900 }) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、決まったことの、いきさつを確かめるときです。', uses(1)],
        ['2つめは、現場から届いた困りごとを拾うときです。', uses(2)],
        ['3つめは、会議の前に、最近のやりとりを見直すときです。', uses(3)],
      ],
    },
    {
      title: '一覧の読み方',
      video: [
        ['では、一覧の読み方を見ていきます。新しい発言ほど、上に並びます。', async (s, ctx) => { await s.open(ctx.base); await s.settle(300) }],
        ['左のメニューの「ナレッジ」にある、「チャット履歴」を開きます。', async (s) => { await s.menu('チャット履歴') }],
        ['1つの枠が、1つの発言です。太い文字が、発言した人の名前です。', async (s) => { await s.look(item('田中 誠'), 1.6); await s.ring(t('田中 誠', { exact: true, tag: 'main span' })) }],
        ['その下に、使っているサービスと、ルームの名前が出ます。', ring(t('Slack · 発注DX 進行', { tag: 'main span', nth: 0 }))],
        ['会話は、つないであるサービスから届きます。手で書き写す必要はありません。', async (s) => { await s.look(null); await s.trace([item('倉庫 伊藤'), item('山本 玲奈')], { ms: 900, stay: 700 }) }],
        ['一覧が空のときは、まだ何も届いていません。管理の担当者に確かめましょう。', ring(t('件表示', { tag: 'main span' }))],
      ],
    },
    {
      title: '言葉で探して、前後を読む',
      video: [
        ['次は、言葉で探します。承認の金額が、どう決まったのかを調べます。', null],
        ['上の欄に「承認」と入れて、「検索」を押します。', search('承認', 250)],
        ['発言の中身のほかに、ルームの名前や、人の名前でも探せます。', ring(word)],
        ['見つかった発言を押すと、右側に、前後の会話が出ます。', async (s) => { await s.click(item('田中 誠'), { ms: 800 }); await s.settle(200) }],
        ['青い線の所が、選んだ発言です。', async (s) => { await s.look(detail, 1.7, { at: [0.5, 0.45] }); await s.ring(t('承認の金額は10万円以上', { tag: 'main aside p' })) }],
        ['同じルームの会話を、前と後に10件ずつまで読めます。', async (s) => { await s.trace([t('小麦粉の在庫数', { tag: 'main aside p' }), t('在庫データの項目定義書', { tag: 'main aside p' })], { ms: 800, stay: 700 }) }],
        ['1つの発言だけで判断せず、流れを読んでから使うと、取り違えを防げます。', async (s) => { await s.trace([t('承認の金額は10万円以上', { tag: 'main aside p' })], { ms: 900, stay: 700 }) }],
      ],
    },
    {
      title: '期間やサービスで絞る',
      video: [
        ['発言の数が多いときは、期間やサービスで絞ります。', async (s, ctx) => { await s.open(`${ctx.base}/knowledge/chat-history`) }],
        ['「過去7日」を押すと、この1週間の発言だけになります。', async (s) => { await s.click(l('過去7日'), { ms: 900 }); await s.settle(300); await s.ring(l('過去7日')) }],
        ['「プラットフォーム」では、サービスを選びます。', async (s) => { await s.ring(l('プラットフォーム')); await pause(700)(s); await s.choose(l('プラットフォーム'), 'LINE'); await s.settle(300) }],
        ['倉庫のグループから、包装フィルムが足りない、と届いていました。', async (s) => { await s.look(item('倉庫 伊藤'), 1.6); await s.ring(t('今日の入荷は8件', { tag: 'main span' })) }],
        ['「添付ありのみ」は、写真やファイルが付いた発言を探すときに使います。', async (s) => { await s.look(null); await s.ring(t('添付ありのみ', { tag: 'main label' })) }],
        ['条件は重ねて効きます。見つからないときは、「すべて」に戻してください。', async (s) => { await s.choose(l('プラットフォーム'), 'すべて'); await s.click(l('すべて', { tag: 'main button' }), { ms: 600 }); await s.settle(200) }],
      ],
    },
    {
      title: '役立てるコツ',
      video: [
        ['最後に、役立てるコツを紹介します。', null],
        ['探す言葉は、短くします。「在庫の数」より「在庫」のほうが、見つけやすくなります。', search('在庫', 200)],
        ['直すべきことを見つけたら、「GAP」や「タスク管理」に書き写しましょう。', async (s) => { await s.look(item('佐藤 美咲'), 1.6); await s.ring(t('小麦粉の在庫数が台帳と', { tag: 'main button span' })) }],
        ['この画面は、読むためのものです。返事は、元のチャットで送ります。', async (s) => { await s.look(null); await s.trace([t('受信タイムライン', { tag: 'main h2' }), t('会話の前後', { tag: 'main h2' })], { ms: 800, stay: 500 }) }],
        ['新しい発言が届いたかどうかは、右上の「更新」で確かめます。', async (s) => { await s.click(button('更新'), { ms: 800 }); await s.settle(200); await s.ring(button('更新')) }],
        ['会話には、外に出せない話も混ざります。画面を見せるときは、気をつけてください。', ring(null)],
        ['チャット履歴の説明は、以上です。まず、最近の困りごとを探してみてください。', async (s) => { await s.point(word, { ms: 900 }) }],
      ],
    },
  ],
}
