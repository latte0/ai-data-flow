import { button, c, go, pause, points, ring, t } from '../dsl.mjs'

/** 画面を開き、一覧の中身が出るまで待つ（読み込みの途中で操作を始めない）。 */
const ready = (s) => s.find(c('main tbody tr input'), { timeout: 15000 })
const start = (path) => async (s, ctx) => { await go(path)(s, ctx); await ready(s); await s.settle(200) }

/** 一覧のます。列は 2=名前 3=カテゴリ 4=パス 5=説明 6=誰が見られるか 7=鮮度・注意点 10=承認状態 11=削除。 */
const cell = (nth, col, inner = '') => c(`main tbody tr:nth-child(${nth}) td:nth-child(${col}) ${inner}`)
/** 撮影の途中で追加する行（一覧の2行目に入る）。 */
const added = (col, inner) => c(`main tbody tr:has(input[value="納品遅れの記録"]) td:nth-child(${col}) ${inner}`)
const head = (text) => t(text, { tag: 'main thead th, main thead button' })
const field = (hint) => c(`main input[placeholder^="${hint}"]`, { nth: 0 })

const uses = points('一次データ所在を使う場面', ['調べものの前に、見る場所を確かめる', '担当が替わるときに、置き場所を引き継ぐ'])
const tips = points('気をつけること', ['パスワードは書かない', '置き場所が変わったら、ここも直す'])

export default {
  purpose: '元のデータがどこに置いてあるかを、一覧にして残します。登録のしかたと、内容を確かめて承認する流れを説明します。',
  chapters: [
    {
      title: '一次データ所在でできること',
      video: [
        ['一次データ所在の使い方を、くわしく説明します。', start('/data-source-locations')],
        ['元のデータが、どこに置いてあるかを、一覧にする画面です。', async (s) => { await s.trace([cell(1, 2, 'input'), cell(1, 4, 'input')], { ms: 600, stay: 600 }) }],
        ['一次データは、手を加える前の、元の記録のことです。', async (s) => { await s.ring(cell(1, 2, 'input')) }],
        ['ファイルの中身は、ここには取り込みません。場所だけを書き残します。', async (s) => { await s.ring(cell(1, 4, 'input')) }],
        ['使う場面は、2つあります。', uses(0)],
        ['1つめは、調べものの前に、どこを見ればよいかを確かめるときです。', uses(1)],
        ['2つめは、担当が替わるときに、置き場所を引き継ぐ場合です。', uses(2)],
      ],
    },
    {
      title: '一覧の見方',
      video: [
        ['まず、一覧の見方です。', go('')],
        ['左のメニューの「共通マスタ」から、「一次データ所在」を開きます。', async (s) => { await s.menu('一次データ所在'); await ready(s) }],
        ['1行が、1つの置き場です。発注台帳は、共有ドライブにあります。', async (s) => { await s.look(cell(1, 3, 'input'), 1.6); await s.trace([cell(1, 2, 'input'), cell(1, 3, 'input')], { ms: 400, stay: 500 }) }],
        ['紙の控えも、しまってある棚の名前で登録できます。', async (s) => { await s.trace([cell(4, 3, 'input'), cell(4, 4, 'input')], { ms: 500, stay: 600 }) }],
        ['表は横に長いので、右へ動かして見ます。', async (s) => { await s.look(null); await s.ring(head('承認状態')) }],
        ['「誰が見られるか」を見ると、どの部署に頼めばよいかが分かります。', async (s) => { await s.look(cell(2, 6, 'input'), 1.6); await s.ring(cell(2, 6, 'input')) }],
        ['見出しを押すと並べ替わり、同じ種類の置き場が、まとまります。', async (s) => { await s.look(null); await s.click(head('カテゴリ'), { ms: 600 }) }],
        ['「鮮度・注意点」には、更新の間隔や、使うときの注意を書きます。', async (s) => { await s.look(cell(1, 7, 'input'), 1.6); await s.ring(cell(1, 7, 'input')) }],
      ],
    },
    {
      title: '置き場を登録する',
      video: [
        ['では、新しい置き場を1つ登録します。', start('/data-source-locations')],
        ['発注を見直すために、納品が遅れた記録も使いたいとします。', async (s) => { await s.settle(200); await s.fill(field('例：Box'), '納品遅れの記録', 180) }],
        ['分類は「共有ドライブ」にして、「追加」を押します。', async (s) => { await s.fill(field('例：共有ドライブ'), '共有ドライブ', 90); await s.click(button('追加'), { ms: 400 }); await s.settle(300) }],
        ['追加した行に、場所を書きます。開く順に書くと、ほかの人も迷いません。', async (s) => { await s.look(added(6, 'input'), 1.5); await s.fill(added(4, 'input'), '倉庫/入荷/納品遅れ.xlsx', 80) }],
        ['「説明」には、何が書いてあるかを、短く入れます。', async (s) => { await s.fill(added(5, 'textarea'), '遅れた日数と理由', 120) }],
        ['ウェブにある資料なら、この欄に、URLをそのまま貼り付けます。', async (s) => { await s.ring(added(8, 'textarea')) }],
        ['見られる人も書いておきます。', async (s) => { await s.fill(added(6, 'input'), '倉庫', 150) }],
        ['入力欄の外を押すと、自動で保存されます。', async (s) => { await s.look(null); await s.away(); await s.settle(200); await s.point(added(2, 'input'), { ms: 300 }) }],
      ],
    },
    {
      title: '確かめて、承認する',
      video: [
        ['続いて、書いた内容が正しいかを確かめます。', start('/data-source-locations')],
        ['実際にその場所を開いて、書いたとおりに置いてあるかを見ます。', async (s) => { await s.trace([cell(1, 2, 'input'), cell(1, 4, 'input')], { ms: 600, stay: 700 }) }],
        ['合っていれば、右端の「承認する」を押します。', async (s) => { await s.ring(cell(1, 10, 'button')); await pause(900)(s); await s.ring(null); await s.click(cell(1, 10, 'button'), { ms: 400 }); await s.settle(400) }],
        ['「承認済み」は、人が場所を確かめた、という印です。', async (s) => { await s.look(cell(1, 10), 1.7); await s.ring(cell(1, 10)) }],
        ['確かめた日も残るので、情報が古くないかを判断できます。', async (s) => { await s.point(cell(1, 10), { dx: 0.3, dy: 0.8, ms: 800 }) }],
        ['後から内容を直すと、「未承認」に戻ります。もう一度確かめるためです。', async (s) => { await s.look(null); await s.append(cell(1, 7, 'input'), '。月末に締める', 80); await s.away(); await s.settle(300); await s.ring(cell(1, 10)) }],
      ],
    },
    {
      title: '気をつけること',
      video: [
        ['最後に、気をつけることを2つ紹介します。', start('/data-source-locations')],
        ['1つめ。パスワードは書かないでください。案件の人が、みんな見る画面です。', async (s) => { await tips(0)(s); await tips(1)(s) }],
        ['2つめ。置き場所が変わったら、この一覧も直します。', tips(2)],
        ['場所が古いままだと、探す人が、また聞いて回ることになります。', async (s) => { await s.hideBoard(); await s.ring(cell(1, 4, 'input')) }],
        ['一次データ所在の説明は、以上です。よく開く資料を、1つ登録してみてください。', async (s) => { await s.ring(field('例：Box')) }],
      ],
    },
  ],
}
