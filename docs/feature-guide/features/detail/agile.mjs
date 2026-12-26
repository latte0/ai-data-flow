import { c, dialogButton, go, l, pause, points, ring, t } from '../dsl.mjs'

/** まとまりの中の、1つの項目。 */
const row = (text) => t(text, { tag: 'main li a', nth: 0 })
const input = (placeholder) => c(`[role="dialog"] input[placeholder="${placeholder}"]`)
const option = (text) => t(text, { exact: true, tag: '[role=option]' })
const box = (nth) => c('[role="dialog"] [role="combobox"]', { nth })
const filter = (text) => t(text, { tag: 'main [role="combobox"]', nth: 0 })
const order = '発注案の自動作成'
const story = '発注の履歴を、商品ごとに見られる'

/** 選ぶ欄を押して、選択肢を選ぶ。 */
async function pick(s, target, text, wait = 600) {
  await s.click(target, { ms: 400 })
  await pause(wait)(s)
  await s.click(option(text), { ms: 500 })
}

const uses = points('アジャイルの画面を使う場面', ['大きな機能ごとの、進み具合を見る', '次の2週間で、どこまでやるかを決める', 'まとまりに入っていない作業を見つける'])

export default {
  purpose: '大きなまとまりごとに、作る機能と進み具合を見る画面です。短い期間ごとの計画づくりに使います。',
  chapters: [
    {
      title: 'アジャイルの画面でできること',
      video: [
        ['アジャイルの使い方を、くわしく説明します。', go('/tasks/agile')],
        ['アジャイルとは、短い期間で区切って、作っては確かめる進め方のことです。', async (s) => { await s.trace([t(order, { nth: 0 }), t('EDI送信', { nth: 0 })], { ms: 550, stay: 900 }) }],
        ['食品会社の発注業務なら、まず発注案を作る機能だけを、先に試してもらいます。', async (s) => { await s.ring(t(order, { nth: 0 })) }],
        ['使ってもらった声を、次の期間に生かせるので、作り直しを減らしやすくなります。', async (s) => { await s.trace([row('発注点を下回った商品'), row('発注案の数量')], { ms: 550, stay: 900 }) }],
        ['この画面では、作るものを、大きなまとまりごとに見られます。', async (s) => { await s.ring(t(order, { nth: 0 })) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、大きな機能ごとの、進み具合を見るときです。', uses(1)],
        ['2つめは、次の2週間で、どこまでやるかを決めるときです。', uses(2)],
        ['3つめは、どのまとまりにも入っていない作業を、見つけるときです。', uses(3)],
      ],
    },
    {
      title: '画面の読み方',
      video: [
        ['まず、画面の開き方と、読み方を、順に見ていきましょう。', async (s, ctx) => { await s.open(ctx.base); await s.settle(500) }],
        ['左のメニューの「推進」の中にある、「アジャイル」を開きます。', async (s) => { await s.menu('アジャイル') }],
        ['紫の印が付いた「エピック」が、大きなまとまりです。', async (s) => { await s.look(t(order, { nth: 0 }), 1.7, { at: [1, 3] }); await s.ring(t(order, { nth: 0 })) }],
        ['その下に、まとまりを作るための、小さな項目が並びます。', async (s) => { await s.trace([row('発注点を下回った商品'), row('発注案の数量'), row('10万円以上')], { ms: 400, stay: 500 }) }],
        ['緑の「ストーリー」は、使う人が何をできるようになるか、を書いたものです。', async (s) => { await s.ring(t('ストーリー', { exact: true, nth: 0 })) }],
        ['たとえば「発注案の数量を画面で直せる」は、発注担当の人から見た言葉です。', async (s) => { await s.ring(null); await s.point(t('発注案の数量を画面で直せる', { nth: 0 }), { ms: 550 }) }],
        ['その右に、担当する期間と、作業の大きさ、今の状態が並びます。', async (s) => { await s.look(t('スプリント1', { nth: 0 }), 1.8); await s.ring(t('スプリント1', { nth: 0 })) }],
        ['右側には、作業の大きさの合計と、終わった割合が出ます。', async (s) => { await s.look(t('SP 合計', { nth: 0 }), 1.8, { at: [1.3, 2] }); await s.trace([t('SP 合計', { nth: 0 }), t('0%', { exact: true, nth: 0 })], { ms: 450, stay: 700 }) }],
        ['左の矢印を押すと、まとまりごとに折りたためます。', async (s) => { await s.look(null); await s.click(l('折りたたむ', { nth: 0 }), { ms: 450 }); await pause(500)(s); await s.click(l('展開する', { nth: 0 }), { ms: 200 }) }],
      ],
    },
    {
      title: 'ストーリーを加える',
      video: [
        ['ストーリーを加えてみましょう。この画面は見るためのもので、加えるのは別の画面です。', go('/tasks/agile')],
        ['右上の「タスク一覧」を押して、タスク管理へ移ります。', async (s) => { await s.click(t('タスク一覧', { tag: 'main button' }), { ms: 500 }); await s.settle(400) }],
        ['「タスクを追加」を押します。', async (s) => { await s.click(t('タスクを追加', { tag: 'main button' }), { ms: 400 }); await s.settle(100) }],
        ['名前には、誰かができるようになることを書きます。', async (s) => { await s.fill(l('例：在庫マスタの設計'), story, 100) }],
        ['機能の名前だけを書くより、何のために作るのかが、伝わりやすくなります。', async (s) => { await s.ring(l('例：在庫マスタの設計')) }],
        ['「種別」は、「タスク」から「ストーリー」に変えます。', async (s) => { await s.look(box(2), 1.5, { at: [1, 0.5] }); await pick(s, box(2), 'ストーリー', 300) }],
        ['「エピック」で、どのまとまりに入れるかを決めます。', async (s) => { await pick(s, box(3), order, 700) }],
        ['まとまりそのものを作るときは、「種別」で「エピック」を選びます。', async (s) => { await s.ring(box(2)) }],
      ],
    },
    {
      title: '大きさと、やる時期を決める',
      video: [
        ['次に、「ストーリーポイント」を入れます。作業の大きさを表す点数です。', async (s) => { await s.ring(input('例：3')) }],
        ['いちばん小さい作業を1と決めて、それとくらべて、何倍くらいかで付けます。', async (s) => { await s.look(input('例：3'), 1.5, { at: [1, 0.5] }); await s.ring(input('例：3')) }],
        ['今回は「3」にします。時間を細かく見積もるより、早く決められます。', async (s) => { await s.ring(null); await s.fill(input('例：3'), '3', 200) }],
        ['「スプリント」は、作業を区切る、短い期間のことです。2週間がよく使われます。', async (s) => { await s.ring(input('例：Sprint 1')) }],
        ['まだ時期を決められないときは、空けたままで構いません。', async (s) => { await s.point(input('例：Sprint 1'), { ms: 450 }) }],
        ['ここには「スプリント2」と書きます。書き方は、いつもそろえてください。', async (s) => { await s.ring(null); await s.fill(input('例：Sprint 1'), 'スプリント2', 150) }],
        ['数字の書き方などが少しでも違うと、別の期間として数えられます。', async (s) => { await s.ring(input('例：Sprint 1')) }],
        ['最後に「追加」を押すと、登録は終わりです。', async (s) => { await s.look(null); await s.click(dialogButton('追加'), { ms: 450 }); await s.settle(150) }],
      ],
    },
    {
      title: '進み具合を確かめる',
      video: [
        ['もう一度、アジャイルの画面を開きます。', go('/tasks/agile')],
        ['選んだまとまりの中に、今のストーリーが入りました。', async (s) => { await s.look(row('発注の履歴を'), 1.6, { at: [0.3, 0] }); await s.ring(row('発注の履歴を')) }],
        ['作業の大きさの合計も、3点増えています。', async (s) => { await s.look(t('SP 合計', { nth: 0 }), 1.8, { at: [1.3, 2] }); await s.ring(t('SP 合計', { nth: 0 })) }],
        ['右の割合は、「処理済」と「完了」になった件数から計算されます。', async (s) => { await s.ring(t('0%', { exact: true, nth: 0 })) }],
        ['作業の途中では増えません。1つ終わるたびに、進んでいきます。', async (s) => { await s.look(t('未対応', { nth: 0, tag: 'main .overflow-hidden span' }), 1.8, { at: [2, 1] }); await s.trace([t('未対応', { nth: 0, tag: 'main .overflow-hidden span' }), t('処理済', { nth: 0, tag: 'main .overflow-hidden span' })], { ms: 450, stay: 700 }) }],
        ['半分まで進んだ作業も、数には入りません。だから、小さく分けておくのが大事です。', async (s) => { await s.ring(t('処理中', { nth: 0, tag: 'main .overflow-hidden span' })) }],
        ['ストーリーの名前を押すと、くわしい画面で、状態を変えられます。', async (s) => { await s.look(null); await s.click(t('発注案の数量を画面で直せる', { nth: 0 }), { ms: 550 }); await s.settle(400) }],
      ],
    },
    {
      title: '次の期間の計画を立てる',
      video: [
        ['次の2週間でやることを決めるときは、期間で絞り込みます。', go('/tasks/agile')],
        ['上の「すべてのスプリント」を押して、「スプリント2」を選びます。', async (s) => { await pick(s, filter('すべてのスプリント'), 'スプリント2', 700); await s.settle(300) }],
        ['この期間にやることだけが残り、合計も、その分だけになります。', async (s) => { await s.trace([t('SP 合計', { nth: 0 }), t('SP 合計', { nth: 1 })], { ms: 500, stay: 800 }) }],
        ['前の期間に終わった大きさとくらべて、多すぎないかを確かめます。', async (s) => { await s.look(t('SP 合計', { nth: 0 }), 1.7, { at: [1, 3] }); await s.ring(t('SP 合計', { nth: 0 })) }],
        ['一度に抱えすぎると、どれも終わらないまま、期間の終わりを迎えてしまいます。', async (s) => { await s.trace([t('SP 合計', { nth: 0 }), t('SP 合計', { nth: 1 })], { ms: 550, stay: 1000 }) }],
        ['多いときは、急がないものを、その次の期間へ回しましょう。', async (s) => { await s.look(null); await s.trace([row('10万円以上'), row('発注の履歴を')], { ms: 500, stay: 600 }) }],
        ['「クリア」を押すと、全部の期間に戻ります。', async (s) => { await s.click(t('クリア', { tag: 'main button' }), { ms: 550 }) }],
      ],
    },
    {
      title: 'つまずきやすい所',
      video: [
        ['最後に、つまずきやすい所を2つお伝えします。', go('/tasks/agile')],
        ['1つめは、下のほうにある「エピック未割当」です。', async (s) => { await s.point(t('エピック未割当', { nth: 0 }), { ms: 450 }); await s.ring(t('エピック未割当', { nth: 0 })) }],
        ['ここには、どのまとまりにも入っていない作業が集まります。', async (s) => { await s.scroll(t('エピック未割当', { nth: 0 }), 260, 800); await s.trace([row('現状調査・GAP分析'), row('購買部ヒアリング')], { ms: 400, stay: 500 }) }],
        ['機能に関わるものがあれば、タスク管理で、エピックを選び直してください。', async (s) => { await s.trace([row('購買部ヒアリング'), row('ASIS業務フロー')], { ms: 550, stay: 900 }) }],
        ['研修や聞き取りのように、機能に関わらない作業は、ここに残っていて構いません。', async (s) => { await s.trace([row('購買部向け操作'), row('要件定義書の作成')], { ms: 550, stay: 900 }) }],
        ['2つめは、1つの項目が、大きすぎることです。', async (s) => { await s.point(row('発注書がEDIで'), { ms: 450 }); await s.ring(row('発注書がEDIで')) }],
        ['1つの期間で終わらない大きさなら、2つに分けると、進み具合が見えてきます。', ring(row('発注書がEDIで'))],
        ['アジャイルの説明は、以上です。まずは、エピックを1つ作ってみてください。', async (s) => { await s.trace([t(order, { nth: 0 }), t('EDI送信', { nth: 0 })], { ms: 550, stay: 600 }) }],
      ],
    },
  ],
}
