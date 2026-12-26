import { c, go, l, pause, points, ring, t } from '../dsl.mjs'

const uses = points('実会議を使う場面', ['会議の内容を、その場で書き残す', '決まったことと、次の作業を確かめる', '前に決めたことを、後から探す'])
const tips = points('書き方のコツ', ['決まったことは、短く言い切る', '次の作業には、担当と期限を付ける', '会議が終わったら、その日のうちに残す'])

/** 追加・編集の小さな画面。 */
const BOX = '.fixed.inset-0[class*="bg-black"]'
const box = c(`${BOX} > div`)
const field = (label, more) => l(label, { within: BOX, ...more })
/** 名札の付いていない書き込み欄。上から 0:アジェンダ 1:議事録本文 2:決定事項 3:ネクストアクション */
const area = (nth) => c(`${BOX} textarea`, { nth })
const heldAt = c(`${BOX} input[type="datetime-local"]`)
/** 決定事項・ネクストアクションを、決定の記録・タスクに変える画面。 */
const lines = c('[role="dialog"]')
const inLines = (text, more) => t(text, { tag: '[role="dialog"] button', ...more })
const save = t('保存', { exact: true, tag: 'button', within: BOX })
const cancel = t('キャンセル', { exact: true, tag: 'button', within: BOX })
const title = (text) => t(text, { tag: 'main tbody td:nth-child(3) span' })
const third = title('発注DX週次定例 第3回')
const fourth = title('発注DX週次定例 第4回')
const cell = (line, column) => c(`main tbody tr:nth-child(${line}) td:nth-child(${column})`)
const head = (text) => t(text, { exact: true, tag: 'main thead th', nth: 0 })
const search = l('実会議をキーワードで検索')
const series = l('会議帯で絞り込み')
const clear = t('クリア', { exact: true, tag: 'main button' })

/** 日時の欄に、今日から days 日後の 10時を入れる。年・月・日・時・分の順に数字を打つ。 */
const dateTime = async (s, days) => {
  const day = new Date(Date.now() + days * 86400000)
  await s.click(heldAt, { dx: 0.08, ms: 700 })
  const two = (value) => String(value).padStart(2, '0')
  const keys = [...String(day.getFullYear()), 'ArrowRight', ...two(day.getMonth() + 1), ...two(day.getDate()), ...'1000']
  for (const key of keys) { await s.press(key); await pause(90)(s) }
}

/** 今日から days 日後を「2027/1/8」の形で。 */
const later = (days) => { const day = new Date(Date.now() + days * 86400000); return `${day.getFullYear()}/${day.getMonth() + 1}/${day.getDate()}` }

export default {
  purpose: '開いた会議ごとに、話したこと、決まったこと、次の作業を残します。書き方と、後からの探し方を説明します。',
  // 定例ではない、1回だけの集まりの見え方を示す
  prepare: async (ctx) => {
    const day = new Date(Date.now() - 6 * 86400000)
    day.setHours(14, 0, 0, 0)
    await ctx.post(`/projects/${ctx.id}/meeting-occurrences`, {
      title: '倉庫の見学と聞き取り', meetingId: null, heldAt: day.toISOString(), attendees: '佐藤 美咲、高橋 健', agenda: '1. 検品の流れを見る 2. 困りごとを聞く',
      minutes: '入荷の多い日は、検品の記録が翌日になることがあると聞いた。', decisions: '・検品の用紙を1枚にまとめる', nextActions: '・新しい用紙の案を作る（佐藤）',
    })
  },
  chapters: [
    {
      title: '実会議でできること',
      video: [
        ['実会議の使い方を、くわしく説明します。', go('/meeting-occurrences')],
        ['実会議は、会議を1回開くごとに、記録を1つ残す画面です。', async (s) => { await s.trace([fourth, third], { ms: 800, stay: 600 }) }],
        ['いわゆる議事録を、決まった形で書きためていきます。', async (s) => { await s.trace([cell(1, 2), cell(1, 3)], { ms: 800, stay: 500 }) }],
        ['「会議マスタ」が会議の予定表なら、こちらは、会議の日記のようなものです。', async (s) => { await s.trace([cell(1, 4), cell(3, 4)], { ms: 900, stay: 700 }) }],
        ['会議に出ていない人にも、何が決まったかを伝えやすくなります。', async (s) => { await s.trace([fourth, third], { ms: 900, stay: 500 }) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、会議で話したことを書き残すときです。', uses(1)],
        ['2つめは、決まったことと、次の作業を確かめるときです。', uses(2)],
        ['3つめは、前に何を決めたのかを、後から探すときです。', uses(3)],
      ],
    },
    {
      title: '一覧の読み方',
      video: [
        ['まず、一覧の読み方を見ていきましょう。', async (s, ctx) => { await s.open(ctx.base) }],
        ['左のメニューから「実会議」を開きます。', async (s) => { await s.menu('実会議（議事録）') }],
        ['1行が、1回の会議です。新しい会議が上に並びます。', async (s) => { await s.look(cell(1, 3), 1.6, { at: [0.45, 1.2] }); await s.trace([cell(1, 2), cell(2, 2), cell(3, 2)], { ms: 700, stay: 300 }) }],
        ['「会議帯」は、どの定例会議の回なのかを表します。', async (s) => { await s.ring(head('会議帯')); await s.point(cell(1, 4), { ms: 800 }) }],
        ['「会議マスタ」に登録した会議の名前が、ここに出ます。', ring(cell(1, 4))],
        ['「倉庫の見学と聞き取り」は、1回だけの集まりです。', async (s) => { await s.point(title('倉庫の見学と聞き取り'), { ms: 800 }) }],
        ['このように、会議帯を選ばずに残すこともできます。', ring(cell(2, 4))],
      ],
    },
    {
      title: '記録を読む',
      video: [
        ['前回の会議の記録を、開いて読んでみましょう。', null],
        ['読みたい会議の行を押します。', async (s) => { await s.click(fourth, { ms: 900 }); await s.settle(100); await s.look(box, 1.25) }],
        ['上から、題名、会議帯、日時、出席した人が並びます。', async (s) => { await s.trace([field('第3回 定例MTG'), heldAt, field('山田、佐藤')], { ms: 600, stay: 500 }) }],
        ['「アジェンダ」は、その日に話すことの順番です。', ring(area(0))],
        ['「議事録本文」には、話した内容と、そうなった理由が書いてあります。', ring(area(1))],
        ['この回では、在庫のデータのつなぎ方が決まらず、日程に響くと話しています。', async (s) => { await s.point(area(1), { ms: 900 }) }],
        ['「決定事項」は、この会議で決まったことです。', async (s) => { await s.point(area(2), { ms: 700 }); await s.ring(area(2)) }],
        ['「ネクストアクション」は、次にする作業です。最後に担当の名前があります。', async (s) => { await s.point(area(3), { ms: 700 }); await s.ring(area(3)) }],
        ['3つに分けてあると、休んだ人も、大事な所だけをすぐに読めます。', async (s) => { await s.trace([area(2), area(3)], { ms: 900, stay: 700 }) }],
        ['次の会議の前に開いて、作業が終わったかを確かめておきましょう。', ring(area(3))],
        ['読み終わったら、「キャンセル」を押して閉じます。', async (s) => { await s.click(cancel, { ms: 900 }); await s.look(null) }],
      ],
    },
    {
      title: '新しい記録を書く',
      video: [
        ['次は、第5回の記録を書いてみます。', async (s, ctx) => { await s.open(`${ctx.base}/meeting-occurrences`); await s.settle(300) }],
        ['「実会議を追加」を押します。', async (s) => { await s.click(t('実会議を追加', { tag: 'main button', nth: 0 }), { ms: 900 }); await s.settle(100); await s.look(box, 1.25) }],
        ['題名は、会議の名前の後ろに「第5回」と付けます。', async (s) => { await s.fill(field('第3回 定例MTG'), '発注DX週次定例 第5回', 110) }],
        ['何回目かを入れておくと、並んだときに見分けやすくなります。', ring(field('第3回 定例MTG'))],
        ['会議帯は、毎週開いている、いつもの定例会議を選びます。', async (s) => { await s.choose(c(`${BOX} select`), '発注DX週次定例'); await s.ring(c(`${BOX} select`)) }],
        ['定例会議ではないときは、ここを空けたままにします。', ring(c(`${BOX} select`))],
        ['開いた日と、始まった時間を入れます。', async (s) => { await dateTime(s, 0) }],
        ['出席者は、名前を「、」で区切って並べます。', async (s) => { await s.fill(field('山田、佐藤'), '田中 誠、佐藤 美咲、山本 玲奈', 100) }],
        ['「アジェンダ」には、話すことの順番を書きます。会議の前に入れても構いません。', async (s) => { await s.fill(area(0), '1. 仕入先の返事 2. 試しに使う商品', 100) }],
      ],
    },
    {
      title: '決まったことを残す',
      video: [
        ['続けて、会議の中身を書いていきます。', null],
        ['まず「議事録本文」に、話したことを短くまとめます。', async (s) => { await s.look(box, 1.25); await s.fill(area(1), '仕入先30社のうち、8社から返事があった。', 80) }],
        ['決めた理由も書いておくと、後で同じ話を繰り返さずに済みます。', ring(area(1))],
        ['「決定事項」には、決まったことだけを書きます。', async (s) => { await s.fill(area(2), '・試しに使うのは、主要な5品目とする', 80) }],
        ['「検討する」ではなく「する」と書くと、後で読んだ人が迷いません。', ring(area(2))],
        ['「ネクストアクション」には、誰が、いつまでに、何をするかを書きます。', async (s) => { await s.fill(area(3), `・残りの22社に電話で確かめる（担当：佐藤、期限：${later(7)}）`, 70) }],
        ['書けたら「保存」を押します。題名だけでも保存できます。', async (s) => { await pause(700)(s); await s.click(save, { ms: 800 }); await s.look(null); await s.settle(200) }],
        ['一覧の上に、第5回の記録が加わりました。', ring(title('発注DX週次定例 第5回'))],
        ['後から直すときも、行を押して、書き直してから保存します。', async (s) => { await s.point(title('発注DX週次定例 第5回'), { ms: 800 }) }],
      ],
    },
    {
      title: '決定の記録と、タスクにする',
      video: [
        ['書いた内容は、ほかの画面でも使えます。保存した第5回の記録を、もう一度開きます。', async (s) => { await s.click(title('発注DX週次定例 第5回'), { ms: 800 }); await s.settle(200); await s.look(box, 1.25) }],
        ['「決定事項」の下の、「決定の記録にする」を押します。', async (s) => { await s.click(t('決定の記録にする', { tag: 'button', within: BOX }), { ms: 800 }); await s.settle(200); await s.look(lines, 1.35) }],
        ['1行ずつ、残す文を選びます。「決めた人」の名前も入れておきます。', async (s) => { await s.fill(l('例：山田', { within: '[role="dialog"]' }), '田中 誠', 90) }],
        ['下のボタンを押すと、左のメニューの「決定の記録」に、会議の名前と一緒に残ります。', async (s) => { await s.click(inLines('件を決定の記録にする'), { ms: 700 }); await s.settle(300); await s.ring(t('件を作りました', { tag: '[role="dialog"] [role="status"]' })) }],
        ['続いて、次の作業です。「タスクにする」を押します。', async (s) => { await s.click(inLines('閉じる', { exact: true, nth: -1 }), { ms: 500 }); await s.look(box, 1.25); await s.click(t('タスクにする', { tag: 'button', within: BOX }), { ms: 800 }); await s.settle(200); await s.look(lines, 1.2) }],
        ['「担当：」「期限：」と書いておくと、名前と日付が、自動で入ります。', async (s) => { await s.trace([c('[role="dialog"] [placeholder="担当"]'), c('[role="dialog"] input[type="date"]')], { ms: 700, stay: 900 }) }],
        ['足したものには「作成済み」と出るので、同じ作業を2回作らずに済みます。', async (s) => { await s.click(inLines('件をタスクにする'), { ms: 600 }); await s.settle(300); await s.ring(t('作成済み', { exact: true, tag: '[role="dialog"] span' })) }],
        ['作ったタスクは、「タスク」の画面で、進み具合を追えます。', async (s) => { await s.ring(t('タスクを見る', { tag: '[role="dialog"] a' })); await pause(1500)(s); await s.click(inLines('閉じる', { exact: true, nth: -1 }), { ms: 500 }); await s.look(null); await s.click(cancel, { ms: 500 }) }],
      ],
    },
    {
      title: '前の会議を探す',
      video: [
        ['記録が増えてきたら、言葉で探せます。', null],
        ['たとえば「夜間」と入れると、その言葉がある会議だけが残ります。', async (s) => { await s.fill(search, '夜間', 300); await s.settle(300); await pause(300)(s); await s.ring(fourth) }],
        ['題名のほかに、議事録や決定事項、出席者の名前からも探します。', async (s) => { await s.ring(search) }],
        ['探したい物の名前を、1つだけ入れると、見つけやすくなります。', async (s) => { await s.point(search, { ms: 900 }) }],
        ['「クリア」を押すと、元の一覧に戻ります。', async (s) => { await s.click(clear, { ms: 800 }); await s.settle(300) }],
        ['会議帯を選んで、同じ定例会議の回だけに絞ることもできます。', async (s) => { await s.choose(series, '月次ステアリングレビュー'); await s.settle(300); await s.ring(series) }],
        ['この会議は、まだ記録が無いので、何も出てきません。', async (s) => { await s.point(t('検索条件に一致する実会議がありません', { nth: 0 }), { ms: 700 }) }],
        ['その右の2つの日付では、開いた日の範囲を決められます。', async (s) => { await s.trace([l('開催日（開始）'), l('開催日（終了）')], { ms: 700, stay: 500 }) }],
        ['調べ終わったら、「クリア」を押しておきます。', async (s) => { await s.click(clear, { ms: 800 }); await s.settle(300) }],
      ],
    },
    {
      title: '書き方のコツ',
      video: [
        ['最後に、書き方のコツを3つ紹介します。', null],
        ['1つめは、決まったことを、短く言い切ることです。', async (s) => { await tips(0)(s); await tips(1)(s) }],
        ['2つめは、次の作業に、担当と期限を付けることです。', tips(2)],
        ['名前と日付があると、次の会議で、できたかどうかを確かめられます。', null],
        ['3つめは、会議の日のうちに残すことです。時間がたつと、理由を忘れてしまいます。', tips(3)],
        ['ごみ箱を押すと、その回の記録が消えます。元には戻せないので、気をつけてください。', async (s) => { await s.hideBoard(); await s.point(l('この実会議を削除', { nth: 0 }), { ms: 900 }); await s.ring(l('この実会議を削除', { nth: 0 })) }],
        ['実会議の説明は、以上です。まず、次に開く会議の記録から残してみてください。', async (s) => { await s.trace([fourth, third], { ms: 800, stay: 500 }) }],
      ],
    },
  ],
}
