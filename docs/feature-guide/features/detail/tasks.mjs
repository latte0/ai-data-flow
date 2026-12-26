import { button, c, dialog, dialogButton, go, l, pause, points, ring, t } from '../dsl.mjs'

const task = (text, more) => t(text, { tag: 'main tbody a', ...more })
const head = (text) => t(text, { tag: 'main thead th' })
const option = (text, more) => t(text, { exact: true, tag: '[role=option]', ...more })
const box = (nth) => c('[role="dialog"] [role="combobox"]', { nth })
const filter = (text) => t(text, { tag: 'main [role="combobox"]', nth: 0 })
const add = t('タスクを追加', { tag: 'main button' })
/** 状態のボタン。左端の列だけ。 */
const state = (text, nth) => t(text, { exact: true, tag: 'main tbody button', nth })

const uses = points('タスク管理を使う場面', ['会議で決まった宿題を、残しておく', '担当ごとの仕事と、期限を確かめる', 'ほかの道具の作業を、まとめて移す'])
const tips = points('続けるコツ', ['名前は「何をどうする」で書く', '担当と期限を、空けたままにしない', '定例会議で、一覧を見ながら直す'])

/** 日付の欄に、今日から数えた日付を入れる。 */
async function date(s, target, days) {
  const day = new Date(Date.now() + days * 86400_000)
  await s.click(target, { dx: 0.06, ms: 500, after: 100 })
  await s.page.keyboard.type(String(day.getFullYear()))
  await s.press('ArrowRight')
  await s.page.keyboard.type(String(day.getMonth() + 1).padStart(2, '0'))
  await s.page.keyboard.type(String(day.getDate()).padStart(2, '0'))
}

/** 選ぶ欄を押して、選択肢を選ぶ。 */
async function pick(s, target, text, wait = 500) {
  await s.click(target, { ms: 500 })
  await pause(wait)(s)
  await s.click(option(text), { ms: 500 })
}

export default {
  purpose: 'やることを1つの一覧にまとめて、担当と期限をそろえます。登録のしかたから、毎日の更新、まとめての取り込みまで説明します。',
  chapters: [
    {
      title: 'タスク管理でできること',
      video: [
        ['タスク管理の使い方を、くわしく説明します。', go('/tasks')],
        ['タスクとは、プロジェクトでやることの、1つ1つを指します。', async (s) => { await s.trace([task('購買部ヒアリング'), task('要件定義書の作成'), task('購買部向け操作トレーニング')], { ms: 450, stay: 450 }) }],
        ['誰が、いつまでに、何をするかを、1つの一覧にまとめる画面です。', async (s) => { await s.trace([head('タイトル'), head('担当'), head('期限'), head('進捗')], { ms: 400, stay: 450 }) }],
        ['メモやメールに散らばった宿題を集めて、抜けや遅れを減らしやすくします。', async (s) => { await s.trace([task('在庫データ連携IFの設計'), task('マスタデータ移行計画')], { ms: 500, stay: 700 }) }],
        ['これは、食品会社の発注業務を改善するための、やることの一覧です。', async (s) => { await s.look(task('現状調査・GAP分析'), 1.4, { at: [0.3, 8] }) }],
        ['聞き取りから、要件定義、操作の研修まで、順に並んでいます。', async (s) => { await s.trace([task('購買部ヒアリング'), task('要件定義書の作成'), task('購買部向け操作トレーニング')], { ms: 450, stay: 500 }) }],
        ['使う場面は、大きく3つあります。', async (s) => { await uses(0)(s); await s.look(null) }],
        ['1つめは、会議で決まった宿題を、忘れないように残すときです。', uses(1)],
        ['2つめは、担当ごとの仕事の量と、期限を確かめるときです。', uses(2)],
        ['3つめは、ほかの道具で管理していた作業を、まとめて移すときです。', uses(3)],
      ],
    },
    {
      title: '一覧の読み方',
      video: [
        ['まず、画面の開き方と、読み方を、順に見ていきましょう。', async (s, ctx) => { await s.open(ctx.base); await s.settle(500) }],
        ['左のメニューの「推進」の中にある、「タスク管理」を開きます。', async (s) => { await s.menu('タスク管理') }],
        ['この表では、横の1列が、1つのタスクを表します。', async (s) => { await s.look(task('現状調査・GAP分析'), 1.6, { at: [0, 3] }); await s.trace([state('処理中', 0), task('現状調査・GAP分析')], { ms: 450, stay: 300 }) }],
        ['左の端は「状態」です。未対応、処理中、処理済、完了の4つから選びます。', async (s) => { await s.trace([state('処理中', 0), state('処理済', 0), state('処理済', 1), state('処理中', 1)], { ms: 500, stay: 400 }) }],
        ['作業が済んだら「処理済」、確認まで終わったら「完了」と使い分けます。', async (s) => { await s.ring(state('処理済', 0)) }],
        ['「優先度」は、高、中、低の3段階です。', async (s) => { await s.ring(null); await s.trace([t('高', { exact: true, tag: 'main tbody span', nth: 1 }), t('中', { exact: true, tag: 'main tbody span', nth: 0 })], { ms: 400, stay: 500 }) }],
        ['名前の前の番号は、仕事の親子です。1の下に、1の1、1の2と続きます。', async (s) => { await s.trace([t('1', { exact: true, tag: 'main tbody span', nth: 0 }), t('1.1', { exact: true, tag: 'main tbody span' }), t('1.2', { exact: true, tag: 'main tbody span' })], { ms: 400, stay: 800 }) }],
        ['旗の印は、節目になるタスクです。', async (s) => { await s.look(task('要件定義書の作成'), 1.8, { at: [0.3, 0.5] }); await s.ring(c('main tbody span[title^="マイルストーン"]')) }],
        ['「先行1」は、先に終わらせるタスクが、1つあるという意味です。', async (s) => { await s.ring(t('先行1', { exact: true, tag: 'main tbody span', nth: 0 })) }],
        ['右のほうには、担当の人と、期限、進み具合が並びます。', async (s) => { await s.look(head('担当'), 1.6, { at: [1.2, 5] }); await s.trace([head('担当'), head('期限'), head('進捗')], { ms: 400, stay: 250 }) }],
        ['期限を過ぎた作業だけを見たいときは、ガントチャートの絞り込みを使います。', async (s) => { await s.ring(head('期限')) }],
        ['「種別」は、タスクや不具合など、仕事の種類を表します。', async (s) => { await s.ring(head('種別')) }],
      ],
    },
    {
      title: 'タスクを加える',
      video: [
        ['次は、タスクを加えます。会議で出た宿題を、例にします。', go('/tasks')],
        ['右上の「タスクを追加」を押します。', async (s) => { await s.ring(add); await pause(700)(s); await s.click(add); await s.ring(null) }],
        ['「タイトル」は、何をどうするのかが分かるように書きます。', async (s) => { await s.look(dialog, 1.4, { at: [0.5, 0.3] }); await s.fill(l('例：在庫マスタの設計'), '仕入先への説明資料をつくる', 100) }],
        ['「資料」とだけ書くと、つくるのか、読むのかが、後で分からなくなります。', async (s) => { await s.ring(l('例：在庫マスタの設計')) }],
        ['「説明」には、背景や、できあがりの形を書いておきます。', async (s) => { await s.ring(null); await s.fill(l('タスクの詳細'), '新しい発注のやり方を、2ページで伝える。質問の窓口も載せる。', 60) }],
        ['「優先度」を「高」にするのは、急ぎのものだけにします。', async (s) => { await pick(s, box(1), '高', 900) }],
        ['何でも「高」にすると、どれから手を付けるかを選べなくなるからです。', async (s) => { await s.ring(box(1)) }],
        ['担当には、1人だけを書きます。分担するときは、タスクを分けます。', async (s) => { await s.ring(null); await s.look(l('例：山田'), 1.4); await s.fill(l('例：山田'), '佐藤 美咲', 120) }],
        ['「期限」も入れます。日付が無いと、後回しになりがちです。', async (s) => { await date(s, c('[role="dialog"] input[type="date"]', { nth: 1 }), 14) }],
        ['下の「カテゴリ」に「導入」などと書くと、後で、同じ種類の仕事を集められます。', async (s) => { await s.look(null); await s.scroll(c('[role="dialog"] textarea'), 500, 900); await s.fill(l('例：設計'), '導入', 150) }],
        ['ほかの欄は、分かるところだけで構いません。「追加」を押します。', async (s) => { await s.scroll(c('[role="dialog"] label', { nth: -1 }), 500, 700); await s.click(dialogButton('追加'), { ms: 450 }); await s.settle(300) }],
        ['一覧のいちばん下に、新しいタスクが入りました。', async (s) => { await s.point(task('仕入先への説明資料をつくる'), { ms: 500 }); await s.look(task('仕入先への説明資料をつくる'), 1.5); await s.ring(task('仕入先への説明資料をつくる')) }],
      ],
    },
    {
      title: '大きな仕事を、小さく分ける',
      video: [
        ['大きな仕事は、小さく分けると進めやすくなります。', go('/tasks')],
        ['「トライアル運用・教育」を例にします。右の端の「＋」を押します。', async (s) => { await s.point(task('トライアル運用・教育'), { ms: 400 }); await s.click(l('サブタスクを追加', { nth: 8 }), { ms: 600 }); await s.settle(200) }],
        ['下の「親タスク」には、もとの仕事が、もう選ばれています。', async (s) => { await s.look(box(4), 1.5); await s.ring(box(4)) }],
        ['名前は「操作の手順書をつくる」にします。', async (s) => { await s.look(null); await s.fill(l('例：在庫マスタの設計'), '操作の手順書をつくる', 60) }],
        ['「先行タスク」では、これより先に終わらせるタスクに印を付けます。', async (s) => { await s.click(t('要件定義書の作成・承認', { tag: '[role="dialog"] label' }), { ms: 550 }); await s.look(t('要件定義書の作成・承認', { tag: '[role="dialog"] label' }), 1.6) }],
        ['順番を決めておくと、ガントチャートでは、矢印でつながって見えます。', async (s) => { await s.ring(t('要件定義書の作成・承認', { tag: '[role="dialog"] label' })) }],
        ['「追加」を押すと、親の仕事の下に、1段下げて並びます。', async (s) => { await s.look(null); await s.click(dialogButton('追加'), { ms: 450 }); await s.settle(150); await toLeft(s); await s.look(task('操作の手順書をつくる'), 1.5); await s.ring(task('操作の手順書をつくる')) }],
        ['同じやり方で、教える人の手配や、日程の案内も、1つずつ加えていきます。', async (s) => { await s.look(null); await s.point(l('サブタスクを追加', { nth: 8 }), { ms: 550 }) }],
        ['分ける目安は、1人が、長くても2週間で終えられる大きさです。', async (s) => { await toLeft(s); await s.trace([task('購買部向け操作トレーニング'), task('発注業務の並行運用'), task('操作の手順書をつくる')], { ms: 450, stay: 500 }) }],
        ['親のタスクを消すと、下のタスクも一緒に消えます。先に中身を確かめてください。', async (s) => { await s.point(l('削除', { nth: 8 }), { ms: 550 }); await s.ring(l('削除', { nth: 8 })) }],
      ],
    },
    {
      title: '毎日の更新',
      video: [
        ['日々の更新は、一覧の上だけで済みます。', go('/tasks')],
        ['作業を始めたら、いちばん左の状態を「処理中」に変えます。', async (s) => { await s.look(state('未対応', 1), 1.6, { at: [0.5, 0] }); await s.click(state('未対応', 1), { ms: 450 }); await s.settle(100); await s.click(option('処理中'), { ms: 450 }) }],
        ['保存のボタンはありません。選んだときに、保存されます。', async (s) => { await s.ring(state('処理中', 4)) }],
        ['状態を変えても、進み具合の数字は、そのままです。', async (s) => { await s.look(null); await s.look(head('進捗'), 1.6, { at: [-0.5, 5] }); await s.ring(head('進捗')) }],
        ['進み具合や担当を直すときは、右の端の鉛筆を押します。', async (s) => { await s.look(null); await s.click(l('編集', { nth: 7 }), { ms: 550 }); await s.settle(200) }],
        ['進み具合は、下のほうにあるつまみを、左右に動かして決めます。', async (s) => { await s.scroll(c('[role="dialog"] textarea'), 260, 300); await s.look(c('[role="dialog"] input[type="range"]'), 1.4); await s.drag(c('[role="dialog"] input[type="range"]'), { by: [180, 0] }, { fromAt: [0.012, 0.5], ms: 700 }) }],
        ['作業が終わったときは、ここも100にしておくと、全体の進み具合が合います。', async (s) => { await s.point(c('[role="dialog"] input[type="range"]'), { dx: 0.97, ms: 900 }) }],
        ['細かい数字にこだわらず、2割、5割、8割くらいで十分です。', async (s) => { await s.ring(c('[role="dialog"] input[type="range"]')) }],
        ['下に「予定工数」と「実績工数」もあります。工数は、かかる時間のことです。', async (s) => { await s.ring(null); await s.trace([t('予定工数', { tag: '[role="dialog"] label' }), t('実績工数', { tag: '[role="dialog"] label' })], { ms: 450, stay: 700 }) }],
        ['両方を残しておくと、次に似た仕事をするとき、見積もりの参考になります。', async (s) => { await s.trace([t('実績工数', { tag: '[role="dialog"] label' }), t('予定工数', { tag: '[role="dialog"] label' })], { ms: 450, stay: 700 }) }],
        ['直し終わったら、右下の「更新」を押します。', async (s) => { await s.look(null); await s.click(dialogButton('更新'), { ms: 550 }); await s.settle(150) }],
      ],
    },
    {
      title: 'くわしい画面で、やり取りを残す',
      video: [
        ['タスクごとに、話し合いの記録も残せます。', async (s, ctx) => { await s.open(`${ctx.base}/tasks`) }],
        ['タスクの名前を押すと、くわしい画面が開きます。', async (s) => { await s.click(task('マスタデータ移行計画'), { ms: 550 }); await s.settle(300) }],
        ['ここに、担当や期間、説明がまとまっています。', async (s) => { await s.trace([t('佐藤 美咲', { nth: 0 }), t('期間', { exact: true, nth: 0 }), t('説明', { exact: true, nth: 0 })], { ms: 400, stay: 450 }) }],
        ['「由来リスク」は、このタスクが、どの心配ごとから生まれたかを示します。', async (s) => { await s.look(t('商品マスタの重複', { tag: 'main a' }), 1.4); await s.ring(t('商品マスタの重複', { tag: 'main a' })) }],
        ['きっかけが分かると、なぜこの作業をするのかを、後からたどれます。', async (s) => { await s.trace([t('商品マスタの重複', { tag: 'main a' })], { ms: 550 }) }],
        ['その下の「親タスク」や「サブタスク」を押すと、つながる仕事へ移れます。', async (s) => { await s.ring(t('未来ERP導入準備', { tag: 'main a' })) }],
        ['下の「コメント」には、決まったことや、質問を書きます。', async (s) => { await s.look(null); await s.fill(l('コメントを入力'), '重複の判断は、仕入先コードを正とします。', 45) }],
        ['「投稿」を押すと、名前と時刻が付いて残ります。', async (s) => { await s.click(button('投稿'), { ms: 450 }); await s.settle(400); await s.ring(t('重複の判断は', { tag: 'main p' })) }],
        ['書き間違えたときは、自分のコメントなら、後から直せます。', async (s) => { await s.point(c('main button[title="編集"]', { nth: 0 }), { ms: 500 }); await s.ring(c('main button[title="編集"]', { nth: 0 })) }],
        ['メールと違い、タスクのそばに経緯が残るので、担当が変わっても追えます。', ring(t('重複の判断は', { tag: 'main p' }))],
        ['その下の「添付ファイル」には、資料や画像を置けます。', async (s) => { await s.look(null); await s.ring(t('ファイルをドラッグ', { nth: 0 })) }],
      ],
    },
    {
      title: '見たいものだけに絞る',
      video: [
        ['タスクが増えてきたら、見たいものだけに絞ります。', go('/tasks')],
        ['検索の欄に言葉を入れると、名前や説明、担当から探します。', async (s) => { await s.fill(l('キーワードで検索'), '仕入先', 200); await s.settle(200) }],
        ['合うタスクだけが残りました。「クリア」で元に戻ります。', async (s) => { await pause(1300)(s); await s.click(t('クリア', { tag: 'main button' }), { ms: 550 }) }],
        ['担当で選ぶと、その人の仕事が、まとめて見られます。', async (s) => { await pick(s, filter('すべての担当'), '佐藤 美咲', 300); await s.settle(200) }],
        ['親のタスクも一緒に残るので、どの仕事の一部かが分かります。', async (s) => { await s.trace([task('未来ERP導入準備'), task('マスタデータ移行計画')], { ms: 450, stay: 700 }) }],
        ['「期限」の見出しを押すと、早い順に並びます。もう一度押すと、逆になります。', async (s) => { await s.click(t('期限', { exact: true, tag: 'main thead button' }), { ms: 450 }); await pause(1600)(s); await s.click(t('期限', { exact: true, tag: 'main thead button' }), { ms: 300 }) }],
        ['3回めで、元の順番に戻ります。', async (s) => { await pause(500)(s); await s.click(t('期限', { exact: true, tag: 'main thead button' }), { ms: 300 }) }],
        ['節目だけを見たいときは、ここで「マイルストーンのみ」を選びます。', async (s) => { await s.click(filter('MS問わず'), { ms: 450 }); await pause(700)(s); await s.ring(option('マイルストーンのみ')); await pause(1200)(s); await s.ring(null); await s.press('Escape') }],
        ['朝いちばんに、自分の担当と「処理中」で絞ると、今日やることが見えます。', async (s) => { await pick(s, filter('すべての状態'), '処理中', 700); await s.settle(200) }],
      ],
    },
    {
      title: 'ほかの形で見る',
      video: [
        ['同じタスクを、別の形でも見られます。', go('/tasks')],
        ['「ボード」を押すと、状態ごとの列に、カードが並びます。', async (s) => { await s.click(t('ボード', { exact: true, tag: 'main button' }), { ms: 500 }); await s.settle(400) }],
        ['カードをつかんで隣の列に置くと、状態が変わります。', async (s) => { await s.trace([t('在庫データ連携IFの設計', { nth: 0 }), t('GAP分析と課題の優先順位付け', { nth: 0 })], { ms: 550, stay: 500 }) }],
        ['止まっている仕事や、たまっている列を見つけるときに向いています。', async (s) => { await s.trace([column('未対応'), column('処理中'), column('処理済')], { ms: 400, stay: 500 }) }],
        ['日程を考えるときは、隣のボタンから、ガントチャートを開きます。', async (s) => { await s.click(t('WBS/ガント', { exact: true, tag: 'main button' }), { ms: 550 }); await s.settle(600) }],
        ['どの画面で直しても、元は同じタスクです。何度も登録する必要はありません。', async (s) => { await s.trace([c('[data-bar]', { nth: 0 }), c('[data-bar]', { nth: 3 })], { ms: 550, stay: 900 }) }],
      ],
    },
    {
      title: 'まとめて取り込む',
      video: [
        ['すでに別の道具で管理しているなら、まとめて取り込めます。', go('/tasks')],
        ['「取り込み」を押すと、3つの入口が出ます。', async (s) => { await s.click(button('取り込み'), { ms: 500 }); await s.settle(200); await s.look(dialog, 1.5) }],
        ['BacklogかJiraなら、書き出したファイルを、そのまま読み込めます。', async (s) => { await s.trace([t('Backlog（CSV）'), t('Jira（CSV）')], { ms: 400, stay: 500 }); await s.look(null); await s.click(t('Backlog（CSV）'), { ms: 400 }) }],
        ['課題の番号が付いていれば、もう一度読み込んでも、二重にはなりません。', async (s) => { await s.click(t('対応フォーマット', { tag: '[role="dialog"] summary' }), { ms: 450 }); await s.ring(t('キー（課題キー', { tag: '[role="dialog"] li' })) }],
        ['文字が読めない形になったら、「文字コード」を変えて、読み直します。', async (s) => { await s.ring(t('文字コード', { exact: true, tag: '[role="dialog"] label' })) }],
        ['Excelの表は、AIが列を読み取って、親子の付いたタスクにします。', async (s) => { await s.ring(null); await s.press('Escape'); await pause(300)(s); await s.click(button('取り込み'), { ms: 400 }); await pause(300)(s); await s.click(t('Excel（AI生成）'), { ms: 400 }); await s.settle(100) }],
        ['「読み取りのヒント」に、どの列が担当で、どの列が期限かを書いておきます。', async (s) => { await s.fill(l('A列が大項目'), 'B列が作業の名前、D列が担当、E列が期限です。', 90) }],
        ['ファイルを選んで、「AIでタスク生成」を押すと、一覧に加わります。', async (s) => { await s.ring(c('[role="dialog"] input[type="file"]')); await pause(2200)(s); await s.ring(t('AIでタスク生成', { tag: '[role="dialog"] button' })) }],
        ['AIは読み違えることもあります。担当と期限を、元の表と見くらべてください。', async (s) => { await s.ring(null); await s.press('Escape'); await s.settle(100); await s.trace([head('担当'), head('期限')], { ms: 500, stay: 800 }) }],
        ['「エクスポート」と「インポート」は、この画面のタスクを、丸ごと移すためのものです。', async (s) => { await s.ring(button('エクスポート')); await pause(2400)(s); await s.ring(button('インポート')) }],
        ['読み込むときに「置換」を選ぶと、ファイルに無いタスクは消えます。', async (s) => { await s.trace([button('インポート')], { ms: 400 }); await s.ring(button('インポート')) }],
      ],
    },
    {
      title: '続けるコツ',
      video: [
        ['最後に、続けるコツを3つ紹介します。', null],
        ['1つめは、名前を「何をどうする」の形で書くこと。', async (s) => { await tips(0)(s); await tips(1)(s) }],
        ['読んだだけで、手を動かせる言葉になっているかが、目安です。', null],
        ['2つめは、担当と期限を、空けたままにしないこと。', tips(2)],
        ['空いていると、誰かがやるだろうと、みんなが思ってしまいます。', null],
        ['決められないときは、決める日を、期限に入れておきます。', null],
        ['3つめは、定例会議で、この一覧を見ながら、その場で直すこと。', tips(3)],
        ['別の資料に書き写さないので、手間が減り、古い情報も残りにくくなります。', async (s) => { await pause(3000)(s); await s.hideBoard() }],
        ['タスク管理の説明は、以上です。次の会議で出た宿題を、3つ登録してみてください。', async (s) => { await s.ring(add) }],
      ],
    },
  ],
}

/** 横に長い表を、左の端まで戻す。 */
async function toLeft(s) {
  await s.frame.evaluate(() => { for (let node = document.querySelector('main table'); node; node = node.parentElement) node.scrollLeft = 0 })
  await pause(200)(s)
}

/** ボードの列の見出し。 */
function column(text) {
  return t(text, { exact: true, tag: 'main span', nth: 0 })
}
