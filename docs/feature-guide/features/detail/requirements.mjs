import { button, c, dialog, dialogButton, go, l, pause, points, ring, t } from '../dsl.mjs'

const uses = points('要求定義を使う場面', ['出てきた要望を、もれなく書き留める', 'どれから作るかを、関係者と話し合う', '開発する会社に、作ってほしいものを伝える'])
const tips = points('要求をうまく書くコツ', ['1つの要求に、1つのことだけを書く', '数字で書く', '要望を出した本人に、読んでもらう'])

const auto = t('発注書を自動で作成する')
/** 要求の番号。拡大しているときは、横に長い題名の代わりに、こちらを指す。 */
const id = (number) => t(`REQ-00${number}`, { exact: true })
const add = t('要求を追加', { tag: 'main button' })
const ai = t('AIで生成', { tag: 'main button' })
/** 中に子がある要求の、左の小さな矢印。 */
const arrow = (nth) => c('main .group > div > button', { nth })
const option = (text) => t(text, { exact: true, tag: '[role="option"]' })
const type = c('[role="dialog"] [role="combobox"]', { nth: 0 })
const priority = c('[role="dialog"] [role="combobox"]', { nth: 1 })
const state = c('[role="dialog"] [aria-label="状態"]')

/** 「インポート」でファイルを選んだ後の、取り込み方をたずねる画面を出す（取り込みはしない）。 */
const pickFile = (s) => s.frame.evaluate(() => {
  const input = document.querySelector('main input[type="file"][accept*="json"]')
  const data = new DataTransfer()
  data.items.add(new File(['{}'], '要求定義-requirements.json', { type: 'application/json' }))
  input.files = data.files
  input.dispatchEvent(new Event('change', { bubbles: true }))
})

export default {
  purpose: 'システムに求めることを、番号を付けて一覧に残します。書き方から、細かく分ける方法、直し方、AIの使い方まで説明します。',
  chapters: [
    {
      title: '要求定義でできること',
      video: [
        ['要求定義の使い方を、くわしく説明します。', go('/requirements')],
        ['要求とは、新しいシステムに「こうしてほしい」と求めることです。', async (s) => { await s.trace([auto, t('発注書をEDIで仕入先へ送る'), t('在庫データを毎晩取り込む')], { ms: 700 }) }],
        ['この画面では、その要求に番号を付けて、一覧に残します。', async (s) => { await s.look(auto, 1.7, { at: [0, 3] }); await s.trace([id(1), id(4), id(5)], { ms: 450, stay: 250 }) }],
        ['これは、食品会社の発注業務を改善する案件の例です。', async (s) => { await s.look(null); await s.ring(auto) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、打ち合わせで出た要望を、もれなく書き留めるときです。', uses(1)],
        ['2つめは、どれから作るかを、関係者と話し合うときです。', uses(2)],
        ['3つめは、開発する会社に、作ってほしいものを伝えるときです。', uses(3)],
      ],
    },
    {
      title: '一覧の読み方',
      video: [
        ['では、一覧の読み方から見ていきましょう。', async (s, ctx) => { await s.open(ctx.base) }],
        ['左のメニューから「要求定義」を開きます。', async (s) => { await s.menu('要求定義') }],
        ['1行が、1つの要求です。左上の小さな番号は、自動で付きます。', async (s) => { await s.look(auto, 1.9, { at: [0, 2.5] }); await s.ring(id(1)) }],
        ['番号があると、会議で「4番の件」のように、短く話せます。', async (s) => { await s.point(id(4)); await s.ring(id(4)) }],
        ['色の付いた「高」や「中」は、優先度です。どれが大事かを表します。', async (s) => { await s.ring(t('高', { exact: true, nth: 0 })); await pause(2200)(s); await s.ring(t('中', { exact: true, nth: 0 })) }],
        ['その隣は状態です。下書き、レビュー中、承認済などがあります。', async (s) => { await s.trace([t('下書き', { exact: true, nth: 0 }), t('レビュー中', { exact: true, nth: 0 }), t('承認済', { exact: true, nth: 0 })], { ms: 650, stay: 450 }) }],
        ['いちばん右の灰色の文字は、要求の種類です。', async (s) => { await s.ring(t('機能要求', { exact: true, nth: 0 })); await pause(1600)(s); await s.ring(t('データ要求', { exact: true, nth: 0 })) }],
        ['左の小さな矢印を押すと、中の細かい要求が開きます。', async (s) => { await s.click(arrow(0), { ms: 900 }) }],
        ['大きな要求を親、細かい要求を子として、重ねて整理できます。', async (s) => { await s.trace([id(1), id(2), id(3)], { ms: 700, stay: 450 }) }],
        ['ここには、10万円以上の発注に部長の承認がいる、という決まりがあります。', async (s) => { await s.look(null); await s.ring(t('10万円以上の発注は')) }],
      ],
    },
    {
      title: '要求を追加する',
      video: [
        ['次は、要求を1つ追加します。例は、承認の記録を残すことです。', go('/requirements')],
        ['右上の「要求を追加」を押します。', async (s) => { await s.ring(add); await pause(700)(s); await s.click(add); await s.ring(null) }],
        ['「タイトル」には、できてほしいことを、1つだけ書きます。', async (s) => { await s.look(dialog, 1.5); await s.fill(l('ユーザー登録機能'), '承認の履歴を残す', 130) }],
        ['「説明」には、誰が、何のために使うのかを書き足します。', async (s) => { await s.fill(l('要求の詳細な説明'), '購買部長が、いつ誰が承認したかを、後から確かめられるようにする', 90) }],
        ['理由が分かると、作る側が、よりよい方法を考えやすくなります。', ring(l('要求の詳細な説明'))],
        ['「タイプ」は、要求の種類です。主なものを3つ紹介します。', async (s) => { await s.click(type, { ms: 800 }) }],
        ['「機能要求」は、システムにできてほしい動きのことです。', async (s) => { await s.point(option('機能要求'), { ms: 700 }) }],
        ['「非機能要求」は、速さや安全性など、動き以外の条件です。', async (s) => { await s.point(option('非機能要求'), { ms: 700 }) }],
        ['「ビジネスルール」は、会社で決めている決まりごとです。', async (s) => { await s.point(option('ビジネスルール'), { ms: 700 }) }],
        ['今回は「機能要求」を選び、「優先度」を「高」にします。', async (s) => { await s.click(option('機能要求'), { ms: 500 }); await s.click(priority, { ms: 700 }); await pause(400)(s); await s.click(option('高'), { ms: 500 }) }],
        ['全部を「高」にすると、順番が決まりません。迷ったら「中」にします。', ring(priority)],
        ['「追加」を押すと、番号が付き、下書きとして一覧に入ります。', async (s) => { await s.click(dialogButton('追加')); await s.look(null); await s.settle(300); await s.point(t('承認の履歴を残す')); await s.ring(t('承認の履歴を残す')) }],
      ],
    },
    {
      title: '細かい要求に分ける',
      video: [
        ['大きな要求は、細かく分けると、作る側に伝わりやすくなります。', go('/requirements')],
        ['行にマウスを重ねると、右の端に、鉛筆と「＋」と、ごみ箱が出ます。', async (s) => { await s.point(t('承認の履歴を残す'), { ms: 800 }); await pause(500)(s); await s.ring(l('子要求を追加', { nth: -1 })) }],
        ['「＋」を押すと、その要求の子として追加できます。', async (s) => { await s.click(l('子要求を追加', { nth: -1 }), { ms: 900 }) }],
        ['「子要求として追加されます」と出ていれば、場所は合っています。', async (s) => { await s.look(dialog, 1.5); await s.ring(t('子要求として追加されます')) }],
        ['「承認した人の名前で探せる」と書いて、追加します。', async (s) => { await s.fill(l('ユーザー登録機能'), '承認した人の名前で探せる', 80); await s.click(dialogButton('追加'), { ms: 700 }) }],
        ['親の左に矢印が付きました。押すと、いま足した子が見えます。', async (s) => { await s.look(null); await s.click(arrow(1), { ms: 800 }) }],
        ['分ける目安は、「できた」か「まだ」かで答えられる大きさです。', async (s) => { await s.ring(t('承認した人の名前で探せる')); await pause(1200)(s); await s.look(t('承認した人の名前で探せる'), 1.7, { at: [0.2, 0] }) }],
      ],
    },
    {
      title: '内容と状態を直す',
      video: [
        ['登録した要求は、後から直せます。', go('/requirements')],
        ['直したい行にマウスを重ねて、鉛筆を押します。', async (s) => { await s.point(t('在庫データを毎晩取り込む'), { ms: 700 }); await pause(400)(s); await s.ring(l('REQ-005 を編集')); await pause(700)(s); await s.click(l('REQ-005 を編集'), { ms: 600 }); await s.ring(null) }],
        ['「要求を編集」が開きました。いまの内容が、そのまま入っています。', async (s) => { await s.look(dialog, 1.3); await s.ring(t('要求を編集', { tag: '[role="dialog"] h2' })) }],
        ['直せるのは、タイトル、説明、タイプ、優先度、それに状態です。', async (s) => { await s.trace([c('#req-title'), c('#req-description'), type, priority, state], { ms: 450, stay: 350 }) }],
        ['「状態」は、話がどこまで進んだかを表します。', async (s) => { await s.look(state, 1.3, { at: [0.5, 2.6] }); await s.ring(state) }],
        ['「レビュー中」は、関係者に見てもらっているところ。「承認済」は、決まったものです。', async (s) => { await s.ring(null); await s.click(state, { ms: 600 }); await pause(300)(s); await s.point(option('レビュー中'), { ms: 700 }); await pause(1700)(s); await s.point(option('承認済'), { ms: 700 }) }],
        ['作り終えたら「実装済」、動きを確かめたら「検証済」にします。', async (s) => { await s.point(option('実装済'), { ms: 700 }); await pause(1300)(s); await s.point(option('検証済'), { ms: 700 }) }],
        ['今回は「承認済」を選んで、「保存」を押します。', async (s) => { await s.click(option('承認済'), { ms: 600 }); await pause(700)(s); await s.click(dialogButton('保存'), { ms: 700 }); await s.settle(200); await s.look(null) }],
        ['一覧の色の付いた文字が、「承認済」に変わりました。', async (s) => { await s.look(t('在庫データを毎晩取り込む'), 1.7, { at: [0.2, 0.5] }); await s.ring(t('承認済', { exact: true, nth: 1 })) }],
        ['状態がそろっていると、どれから作ってよいのかが、ひと目で分かります。', async (s) => { await s.look(null); await s.trace([t('下書き', { exact: true, nth: 0 }), t('承認済', { exact: true, nth: 0 })], { ms: 700, stay: 700 }) }],
      ],
    },
    {
      title: 'AIで下書きを作る',
      video: [
        ['議事録やメモがあるときは、AIに下書きを作ってもらえます。', go('/requirements')],
        ['「AIで生成」を押すと、文章を入れる欄が開きます。', async (s) => { await s.ring(ai); await pause(600)(s); await s.click(ai); await s.ring(null); await s.click(c('[role="dialog"] textarea')); await s.look(dialog, 1.4) }],
        ['打ち合わせで出た要望を、話し言葉のまま入れてかまいません。', async (s) => { await s.fill(c('[role="dialog"] textarea'), '在庫が少なくなったら、朝のうちに知らせてほしい。発注の金額を間違えたときは、送る前に止めてほしい。', 45) }],
        ['「使うAIモデル」は、AIの種類です。変えると、案件の全員に反映されます。', async (s) => { await s.point(t('使うAIモデル', { nth: 0 }), { ms: 700 }); await s.ring(t('使うAIモデル', { nth: 0 })) }],
        ['「要求に変換」を押すと、AIが要求を1つずつに分けます。', async (s) => { await s.point(t('要求に変換', { tag: '[role="dialog"] button' }), { ms: 700 }); await s.ring(t('要求に変換', { tag: '[role="dialog"] button' })) }],
        ['大きな要求は親、細かい要求は子の形で入ります。', async (s) => { await s.press('Escape'); await s.look(null); await s.click(arrow(0), { ms: 700 }); await s.trace([t('発注点を下回った商品を一覧')], { ms: 500 }) }],
        ['途中で確かめる画面は出ず、結果はそのまま一覧に加わります。', async (s) => { await s.trace([auto, t('発注書をEDIで仕入先へ送る'), t('在庫データを毎晩取り込む')], { ms: 700, stay: 500 }) }],
        ['内容も優先度も、AIの案です。1つずつ読んで確かめてください。', async (s) => { await s.look(t('10万円以上の発注は'), 1.8, { at: [0.3, 0] }); await s.trace([t('高', { exact: true, nth: 2 }), t('ビジネスルール', { exact: true, nth: 0 })], { ms: 700, stay: 400 }) }],
        ['直す所があれば鉛筆で直し、合わないものは、右の端のごみ箱で消します。', async (s) => { await s.look(null); await s.point(l('削除', { nth: 2 }), { ms: 800 }); await s.ring(l('削除', { nth: 2 })) }],
      ],
    },
    {
      title: '資料と控えを残す',
      video: [
        ['要求のもとになった資料も、同じ画面に置いておけます。', go('/requirements')],
        ['下の「関連資料」に、ファイルを重ねて離すと保存されます。', async (s) => { await s.look(t('ファイルをドラッグ'), 1.3, { at: [0.5, 0] }); await s.point(t('ファイルをドラッグ'), { ms: 900 }); await s.ring(t('ファイルをドラッグ')) }],
        ['枠を押して、ファイルを選んでもかまいません。', async (s) => { await s.trace([t('関連資料', { exact: true }), t('ファイルをドラッグ')], { ms: 800 }) }],
        ['置いた資料は、「ナレッジ取り込み」でも使えます。', async (s) => { await s.point(t('ナレッジ取り込み', { exact: true, tag: 'main a' }), { ms: 700 }); await s.ring(t('ナレッジ取り込み', { exact: true, tag: 'main a' })) }],
        ['ナレッジは、資料の中身をためて、後から探せるようにする機能です。', async (s) => { await pause(1500)(s); await s.trace([t('ナレッジの取り込み元')], { ms: 800 }) }],
        ['「エクスポート」を押すと、要求を1つのファイルに保存できます。', async (s) => { await s.look(null); await s.point(button('エクスポート'), { ms: 900 }); await s.ring(button('エクスポート')) }],
        ['大きく直す前に、控えとして取っておくと安心です。', async (s) => { await s.trace([auto, button('エクスポート')], { ms: 900 }) }],
        ['控えは「インポート」で読み込みます。方法は、2つから選びます。', async (s) => { await s.point(button('インポート'), { ms: 700 }); await s.ring(button('インポート')); await pause(900)(s); await s.ring(null); await pickFile(s); await pause(400)(s); await s.look(dialog, 1.6) }],
        ['「置換」を選ぶと、ファイルに無い要求は消えます。気をつけてください。', async (s) => { await s.point(t('置換で取り込む', { tag: '[role="dialog"] button' }), { ms: 700 }); await s.ring(t('置換で取り込む', { tag: '[role="dialog"] button' })) }],
      ],
    },
    {
      title: '気をつける所と、書くコツ',
      video: [
        ['最後に、気をつける所と、うまく書くコツです。', async (s, ctx) => { await s.press('Escape'); await s.open(`${ctx.base}/requirements`) }],
        ['ごみ箱で親を消すと、中の子も一緒に消えます。先に開いて確かめましょう。', async (s) => { await pause(600)(s); await s.click(arrow(0), { ms: 900 }); await s.trace([t('発注点を下回った商品を一覧'), t('10万円以上の発注は')], { ms: 500 }) }],
        ['書くコツの1つめは、1つの要求に、1つのことだけを書くことです。', async (s) => { await tips(0)(s); await tips(1)(s) }],
        ['2つめは、数字で書くこと。「早く」ではなく「3秒以内」とします。', tips(2)],
        ['3つめは、要望を出した本人に、読んで確かめてもらうことです。', tips(3)],
        ['要求定義の説明は、以上です。まずは1つ、登録してみてください。', async (s) => { await s.hideBoard(); await s.point(add, { ms: 900 }); await s.ring(add) }],
      ],
    },
  ],
}
