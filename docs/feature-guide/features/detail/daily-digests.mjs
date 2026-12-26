import { button, c, go, l, pause, points, ring, t } from '../dsl.mjs'

const uses = points('日次ダイジェストを使う場面', ['休んだ日の動きに追いつく', '週の報告をまとめる', 'いつ決まったことかを、後から調べる'])

const row = t('在庫連携の仕様が届いた')
const text = c('main textarea', { nth: 0 })
const links = c('main textarea', { nth: 1 })
/** 開いた行の「タイトル」「出典メモ」（最初の2つは、上の追加の欄）。 */
const field = (nth) => c('main input', { nth: nth + 2 })
const opened = async (s, ctx) => { await s.open(`${ctx.base}/daily-digests`); await s.click(row, { ms: 300 }) }

export default {
  purpose: 'その日の動きを、1日1件の短いまとめで残します。書き方から、ほかの人に確かめてもらう方法まで説明します。',
  chapters: [
    {
      title: '日次ダイジェストでできること',
      video: [
        ['日次ダイジェストの使い方を、くわしく説明します。', go('/daily-digests')],
        ['これは、その日の動きを、1日に1件、短くまとめておく場所です。', async (s) => { await s.trace([row, t('要件定義のレビュー')], { ms: 900, stay: 700 }) }],
        ['チャットやメールを全部読み返さなくても、流れをつかめます。', ring(row)],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、休んだ日の動きに、後から追いつくときです。', uses(1)],
        ['2つめは、1週間の報告を、まとめるときです。', uses(2)],
        ['3つめは、いつ決まったことかを、後から調べるときです。', uses(3)],
      ],
    },
    {
      title: '画面の読み方',
      video: [
        ['では、画面の読み方から見ていきましょう。', async (s, ctx) => { await s.open(ctx.base) }],
        ['左のメニューから「日次ダイジェスト」を開きます。', async (s) => { await s.menu('日次ダイジェスト') }],
        ['新しい日付が、上に並びます。', async (s) => { await s.trace([row, t('要件定義のレビュー')], { ms: 600 }) }],
        ['行を押すと、その日の中身が開きます。', async (s) => { await s.click(row, { ms: 900 }) }],
        ['「本文」には、その日に起きたことが、短く書いてあります。', async (s) => { await s.ring(text); await pause(1300)(s); await s.look(text, 1.5, { at: [0.25, 0.4] }) }],
        ['「出典メモ」は、何を見てまとめたかの記録です。', async (s) => { await s.look(null); await s.ring(field(1)) }],
        ['いちばん下には、もとの資料のリンクを、1行に1つずつ書けます。', ring(links)],
      ],
    },
    {
      title: '今日の分を書く',
      video: [
        ['次は、今日の分を書いてみましょう。', go('/daily-digests')],
        ['「対象日」は、今日になっています。昨日の分なら、日付を変えます。', ring(c('main input[type="date"]'))],
        ['「タイトル」には、いちばん大きな出来事を書きます。', async (s) => { await s.fill(l('未入力なら日付だけ'), '仕入先への確認を始めた', 110) }],
        ['「追加」を押すと、今日の行ができて、そのまま開きます。', async (s) => { await s.click(button('追加'), { ms: 800 }); await s.settle(200) }],
        ['本文は、「決まったこと」と「次にすること」に分けると読みやすくなります。', async (s) => { await s.fill(text, '決まったこと: 確認の締め切りは今週の金曜\n次にすること: 佐藤さんが、残り18社に電話する', 65) }],
        ['保存のボタンはありません。欄の外を押すと、自動で保存されます。', async (s) => { await pause(1500)(s); await s.away() }],
        ['何を見て書いたかも残すと、後で確かめやすくなります。', async (s) => { await s.fill(field(1), 'チャット 12件 / メール 3件', 90); await s.away() }],
      ],
    },
    {
      title: '読んで、承認する',
      video: [
        ['書いたまとめは、別の人に読んでもらうと安心です。', opened],
        ['内容が正しければ、「承認する」を押します。', async (s) => { await s.look(t('承認する', { exact: true, tag: 'main button' }), 1.7, { at: [0, 3] }); await s.click(t('承認する', { exact: true, tag: 'main button' }), { ms: 800 }) }],
        ['「承認済み」に変わり、日付と、承認した人が残ります。', async (s) => { await pause(500)(s); await s.ring(t('承認済み', { exact: true, nth: 1 })) }],
        ['後から書き直すと、「未承認」に戻ります。', async (s) => { await s.look(null); await s.append(text, '（仕様の確認は来週まで）', 45); await s.away() }],
        ['確かめた後の変更が、見逃されにくくなります。', async (s) => { await s.look(row, 1.7, { at: [0.2, 1.5] }); await s.ring(t('未承認', { exact: true, nth: 2 })) }],
        ['そのときは、もう一度読んで、承認し直してください。', async (s) => { await s.point(t('承認する', { exact: true, tag: 'main button' }), { ms: 800 }); await s.ring(t('承認する', { exact: true, tag: 'main button' })) }],
      ],
    },
    {
      title: '気をつける所',
      video: [
        ['最後に、気をつける所です。', go('/daily-digests')],
        ['まとめは、自動ではできません。書く人を決めておきましょう。', async (s) => { await s.trace([l('未入力なら日付だけ'), button('追加')], { ms: 900, stay: 500 }) }],
        ['外のAIをつないでいる場合は、AIに書いてもらうこともできます。', async (s) => { await s.trace([row], { ms: 900 }) }],
        ['そのときも、読んで承認するのは、人の仕事です。', async (s) => { await s.ring(t('未承認', { exact: true, nth: 0 })) }],
        ['同じ日の分は、2つ作れません。その日の行に書き足します。', ring(row)],
        ['消すと元に戻せません。日付を確かめてから、ごみ箱を押してください。', async (s) => { await s.point(l('このダイジェストを削除', { nth: 0 }), { ms: 900 }); await s.ring(l('このダイジェストを削除', { nth: 0 })) }],
        ['日次ダイジェストの説明は、以上です。今日の分を、3行で書いてみてください。', async (s) => { await s.point(button('追加'), { ms: 900 }); await s.ring(button('追加')) }],
      ],
    },
  ],
}
