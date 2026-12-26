import { button, c, dialog, l, pause, t } from '../dsl.mjs'

const node = (text) => t(text, { tag: '.react-flow__node' })
/** 帯の見出し（左端）。 */
const lane = (text) => t(text, { exact: true, tag: '.react-flow__node span, .react-flow__node div' })
const edge = (nth) => c('.react-flow__edge', { nth })
const chip = (text) => t(text, { tag: '.react-flow__edgelabel-renderer div, .react-flow__edgelabel-renderer span' })
const save = button('保存')

const full = async (s) => { if (await s.has(button('全画面'), 1500)) await s.click(button('全画面'), { ms: 350 }); await s.settle(300) }
const openFlow = (key) => async (s, ctx) => { await s.open(`${ctx.base}/flows/${ctx[key]}`); await full(s) }

const uses = ['業務を整理して、認識を合わせる', '手作業や二重入力などの、困りごとを見つける', '新しいシステムを入れた後の流れを描く']
const tips = ['1枚に詰め込みすぎない', '現状と理想を、同じ図に混ぜない', '思い込みで描かず、現場の人に見せて直す']

/** 帯の中の、ある作業と同じ横位置で右クリックする。 */
async function rightClick(s, role, above, shift = 0) {
  const [row, column] = [await s.box(node(role)), await s.box(node(above))]
  await s.click(node(role), { button: 'right', dx: (column.x + column.width / 2 + shift - row.x) / row.width, ms: 700 })
}

/** 置いたばかりの作業の設定を開いて、名前を入れる。 */
async function name(s, text, from = '新規処理') {
  await s.click(node(from), { ms: 350, after: 200 })
  await s.click(l('例: 注文を受け付ける'), { ms: 350, after: 80 })
  await s.frame.evaluate(() => document.activeElement?.select?.())
  await s.type(text, 25)
}

export default {
  purpose: '仕事の流れを、担当ごとの帯に並べて1枚の図にします。図の読み方から、作り方、共有のしかたまで説明します。',
  chapters: [
    {
      title: '業務フローでできること',
      video: [
        ['業務フローの使い方を、くわしく説明します。', openFlow('asis')],
        ['業務フローは、仕事の流れを、1枚の図にまとめる機能です。', async (s) => { await s.trace([node('開始'), node('上長承認')], { ms: 1100 }) }],
        ['誰が、どの順番で、何をしているのかが、ひと目で分かります。', async (s) => { await s.trace([node('営業部'), node('購買部'), node('基幹システム')], { ms: 700, stay: 500 }) }],
        ['これは、原材料を発注する業務の、今の流れです。', async (s) => { await s.ring(t('発注業務（現状）')) }],
        ['営業部が見込みを連絡し、購買部が在庫を調べて、発注書を送ります。', async (s) => { await s.look(c('.react-flow'), 1.17); await s.trace([node('受注見込みを連絡'), node('在庫数を目視確認'), node('発注書をFAXで送信')], { ms: 800, stay: 700 }) }],
        ['文章の手順書では気づきにくい、担当から担当への受け渡しも見えます。', async (s) => { await s.look(node('在庫数を目視確認'), 2, { at: [0, 0] }); await s.trace([node('受注見込みを連絡'), node('在庫数を目視確認')], { ms: 900, stay: 500 }) }],
        ['使う場面は、大きく3つあります。', async (s) => { await s.board({ title: '業務フローを使う場面', items: uses, shown: 0 }) }],
        ['1つめは、聞き取った業務を整理して、関係者で認識を合わせるときです。', async (s) => { await s.board({ title: '業務フローを使う場面', items: uses, shown: 1 }) }],
        ['2つめは、手作業や二重入力のような、困りごとを見つけるときです。', async (s) => { await s.board({ title: '業務フローを使う場面', items: uses, shown: 2 }) }],
        ['3つめは、新しいシステムを入れた後の流れを、先に描いておくときです。', async (s) => { await s.board({ title: '業務フローを使う場面', items: uses, shown: 3 }) }],
      ],
    },
    {
      title: '図の読み方',
      video: [
        ['では、図の読み方から見ていきましょう。', null],
        ['横に伸びる帯が、担当です。画面では「ロール」と呼びます。', async (s) => { await s.ring(node('購買部')) }],
        ['名前の左の印で、人の担当か、システムかを見分けられます。', async (s) => { await s.look(node('購買部'), 2, { at: [0, 0.9] }); await s.trace([lane('購買部'), lane('基幹システム')], { ms: 800, stay: 900 }) }],
        ['四角は、1つ1つの作業です。左から右へ、順番に進みます。', async (s) => { await s.look(node('受注見込みを連絡'), 1.9, { at: [0.5, 1] }); await s.trace([node('開始'), node('受注見込みを連絡'), node('在庫数を目視確認')], { ms: 700 }) }],
        ['四角の色は、作業の種類です。緑は始まり、赤は終わりを表します。', async (s) => { await s.ring(node('開始')); await pause(2600)(s); await s.look(node('完了'), 1.9); await s.ring(node('完了')) }],
        ['青は通常の処理、水色は人の手作業、紫はシステムの処理です。', async (s) => { await s.look(node('発注量をExcelで算定'), 1.75, { at: [0, 2] }); await s.ring(node('発注量をExcelで算定')); await pause(1200)(s); await s.ring(node('在庫数を目視確認')); await pause(1200)(s); await s.ring(node('在庫データ照会')) }],
        ['黄色のひし形は分岐です。上長が承認するかどうかで、道が分かれます。', async (s) => { await s.look(node('上長承認'), 2.2); await s.ring(node('上長承認')) }],
        ['承認されれば右の作業へ、差し戻されれば、前の作業に戻ります。', async (s) => { await s.ring(null); await s.trace([node('発注書をFAXで送信')], { ms: 900, stay: 900 }); await s.trace([node('上長承認'), node('発注量をExcelで算定')], { ms: 700 }) }],
        ['矢印に付いている小さなラベルは、受け渡す情報です。', async (s) => { await s.look(chip('受注見込みリスト'), 2.2); await s.ring(chip('受注見込みリスト')) }],
        ['ここでは、営業部が「受注見込みリスト」を、購買部に渡しています。', async (s) => { await s.trace([node('受注見込みを連絡'), node('在庫数を目視確認')], { ms: 1000, stay: 800 }) }],
        ['付箋には、図だけでは伝わらない、現場の気づきを書いておきます。', async (s) => { await s.look(node('在庫の目視転記で'), 2.4); await s.ring(node('在庫の目視転記で')) }],
        ['ここには、数え間違いが月に3件から5件起きている、とあります。', async (s) => { await s.trace([node('在庫の目視転記で')], { ms: 600 }) }],
        ['このように、流れと困りごとを同じ場所に残せるのが、強みです。', async (s) => { await s.look(null); await s.trace([node('FAXの控え管理')], { ms: 800 }) }],
      ],
    },
    {
      title: '新しい図を作る',
      video: [
        ['次は、新しい図を作ります。届いた品物を確かめる「検収」を例にします。', async (s, ctx) => { await s.open(ctx.base) }],
        ['左のメニューから「業務フロー」を開きます。', async (s) => { await s.menu('業務フロー') }],
        ['これまでに作った図が、領域ごとに並んでいます。', async (s) => { await s.ring(t('発注業務（現状）', { nth: 0 })) }],
        ['領域は、業務のまとまりです。左の一覧で選ぶと、図を絞り込めます。', async (s) => { await s.click(t('検収', { exact: true, nth: 0 }), { ms: 800 }); await pause(1500)(s); await s.click(t('すべてのフロー', { nth: 0 })) }],
        ['新しく作るときは、右上の「フロー作成」を押します。', async (s) => { await s.ring(t('フロー作成', { tag: 'main button' })); await pause(900)(s); await s.click(t('フロー作成', { tag: 'main button' })); await s.ring(null) }],
        ['名前には、業務の名前と、現状かどうかを入れると、後で探しやすくなります。', async (s) => { await s.look(dialog, 1.35); await s.fill(l('注文処理フロー'), '検収業務（現状）', 100) }],
        ['説明には、どこから始まり、どこで終わるかを書きます。', async (s) => { await s.fill(l('フローの説明を入力'), '荷物の到着から在庫の登録まで', 90) }],
        ['範囲を先に決めておくと、描いている途中で迷いません。', async (s) => { await s.ring(l('フローの説明を入力')) }],
        ['領域は、調達の中の「検収」を選びます。', async (s) => { await s.click(t('領域を選択', { within: '[role="dialog"]' })); await pause(500)(s); await s.click(t('検収', { exact: true, tag: 'span', within: '[role="dialog"]' })) }],
        ['種別は、今の流れなら「ASIS」、目指す流れなら「TOBE」です。', async (s) => { await s.ring(t('ASIS（現状）', { tag: 'button' })); await pause(2200)(s); await s.ring(t('TOBE（あるべき姿）', { tag: 'button' })) }],
        ['今回は「ASIS」のまま、「作成」を押します。', async (s) => { await s.ring(null); await s.click(t('ASIS（現状）', { tag: 'button' })); await s.click(t('作成', { exact: true, tag: '[role="dialog"] button' })); await s.look(null); await s.settle(300) }],
      ],
    },
    {
      title: '担当の帯を用意する',
      video: [
        ['図ができたら、まず担当の帯を用意します。', async (s) => { if (await s.has(t('フロー作成', { tag: 'main button' }), 500)) { await s.click(t('検収業務（現状）', { nth: 0 })); await s.settle(900) } }],
        ['広く使えるように、「全画面」を押しておきます。', async (s) => { await s.ring(button('全画面')); await pause(800)(s); await s.click(button('全画面')); await s.ring(null) }],
        ['帯は、プロジェクトの中で共通です。一度作れば、ほかの図でも使えます。', async (s) => { await s.trace([node('営業部'), node('購買部'), node('倉庫'), node('基幹システム')], { ms: 500, stay: 450 }) }],
        ['足りない担当は、左上の「追加・編集」から足します。', async (s) => { await s.look(t('追加・編集'), 1.8); await s.click(t('追加・編集'), { ms: 700 }) }],
        ['「ロール追加」を押して、名前を書きます。ここでは「品質管理」です。', async (s) => { await s.click(button('ロール追加')); await s.fill(l('ロール名（例'), '品質管理', 130) }],
        ['人かシステムかを選んで、「追加」を押します。', async (s) => { await pause(1200)(s); await s.click(button('追加')); await s.settle(400) }],
        ['帯の並びは、「レーンの順番」で変えられます。', async (s) => { await s.click(t('レーンの順番')); await s.settle(200); await s.look(dialog, 1.5) }],
        ['仕事が流れる順に、上から並べると、線が交差しにくくなります。', async (s) => { await s.trace([t('倉庫', { within: '[role="dialog"]' }), t('品質管理', { within: '[role="dialog"]' })], { ms: 700 }) }],
        ['「品質管理」を1つずつ上げて、「倉庫」のすぐ下に置きます。', async (s) => { for (let i = 0; i < 2; i += 1) { await s.click(l('上へ', { nth: 5 - i, within: '[role="dialog"]' }), { ms: 600 }); await pause(350)(s) } }],
        ['「保存」を押すと、図の帯も同じ順番に並び直します。', async (s) => { await s.click(t('保存', { exact: true, tag: '[role="dialog"] button' })); await s.look(null); await s.settle(400); await s.click(t('閉じる', { nth: 0 })) }],
      ],
    },
    {
      title: '作業を並べて、つなぐ',
      video: [
        ['ここから、作業を並べていきます。', null],
        ['置きたい帯の中で右クリックして、「処理ノード追加」を選びます。', async (s) => { await s.click(node('倉庫'), { button: 'right', dx: 0.35, ms: 900 }); await pause(700)(s); await s.click(t('処理ノード追加')); await s.settle(500) }],
        ['追加した作業を押すと、右側に設定が開きます。', async (s) => { await s.click(node('新規処理')); await s.look(c('main select', { nth: 0 }), 1.6) }],
        ['名前は「荷物を受け取る」のように、何をどうするか、で書きます。', async (s) => { await s.fill(l('例: 注文を受け付ける'), '荷物を受け取る', 150) }],
        ['「種別」では、手作業や分岐など、作業の種類を選びます。', async (s) => { await s.choose(c('main select', { nth: 0 }), '手作業') }],
        ['「処理時間」も書いておくと、時間のかかる作業を見つけやすくなります。', async (s) => { await s.fill(l('例: 約10分'), '10分/件', 130) }],
        ['受け取る情報と渡す情報は、一覧から選びます。ここでは「納品書」です。', async (s) => { await s.look(t('納品書', { nth: 0, tag: 'main label' }), 1.6); await s.click(t('納品書', { nth: 0, tag: 'main label' }), { ms: 700 }) }],
        ['最後に「保存」を押すと、図に反映されます。', async (s) => { await s.look(null); await s.click(save); await s.settle(500) }],
        ['次の作業は、もっと簡単に足せます。', async (s) => { await s.point(node('荷物を受け取る')) }],
        ['作業の端の丸から線を引き、何もない所で離してみてください。', async (s) => { await s.drag(node('荷物を受け取る'), { by: [300, 0] }, { fromAt: [1, 0.5], ms: 1500 }); await s.settle(500) }],
        ['線の先に、次の作業がそのまま作られます。', async (s) => { await s.ring(node('新規処理')) }],
        ['名前を「数を納品書と照らし合わせる」にして、保存します。', async (s) => { await name(s, '数を納品書と照らし合わせる'); await s.click(save); await s.settle(300) }],
        ['続けて、数が合っているかどうかの分岐を置きます。', async (s) => { await s.drag(node('照らし合わせる'), { by: [300, 0] }, { fromAt: [1, 0.5], ms: 700 }); await pause(300)(s); await name(s, '数は合っているか') }],
        ['種別を「分岐」に変えると、黄色のひし形に変わります。', async (s) => { await s.choose(c('main select', { nth: 0 }), '分岐'); await s.click(save); await s.settle(300) }],
        ['図が大きくなってきたら、左下のボタンで、全体を映せます。', async (s) => { await s.click(c('.react-flow__controls-fitview'), { ms: 900 }); await s.settle(300) }],
        ['数が合えば、基幹システムに登録します。帯で「システム連携追加」を選びます。', async (s) => { await rightClick(s, '基幹システム', '数は合っているか'); await pause(500)(s); await s.click(t('システム連携追加')); await s.settle(200); await name(s, '在庫を登録する', 'システム連携') }],
        ['名前を付けたら、分岐の端の丸から、この作業まで線を引きます。', async (s) => { await s.click(save, { ms: 350 }); await pause(300)(s); await s.connect(node('数は合っているか'), 'bottom', node('在庫を登録する'), 'top') }],
        ['合わなければ、購買部が仕入先に連絡します。こちらも同じように描きます。', async (s) => { await rightClick(s, '購買部', '数は合っているか', 200); await s.click(t('処理ノード追加'), { ms: 300 }); await pause(300)(s); await name(s, '仕入先に連絡する'); await s.click(save, { ms: 300 }); await pause(200)(s); await s.connect(node('数は合っているか'), 'right', node('仕入先に連絡する'), 'bottom', { ms: 700 }) }],
      ],
    },
    {
      title: '線と並びを整える',
      video: [
        ['次に、線と並びを整えます。', null],
        ['線を押すと、右側に矢印の設定が開きます。', async (s) => { await s.clickEdge(edge(2)); await s.settle(200); await s.look(l('例: 承認後'), 1.6) }],
        ['分岐から出る線には、「合っている」のように、条件を必ず書きます。', async (s) => { await s.fill(l('例: 承認後'), '合っている', 100); await s.look(null); await s.click(save, { ms: 400 }); await s.settle(200) }],
        ['もう1本の線には、「合わない」と書いておきます。', async (s) => { await s.clickEdge(edge(3), 0.3); await s.fill(l('例: 承認後'), '合わない', 110); await s.click(save); await s.settle(200) }],
        ['条件がないと、読む人は、どちらへ進むのか分かりません。', async (s) => { await s.trace([node('在庫を登録する'), node('仕入先に連絡する')], { ms: 900, stay: 400 }) }],
        ['作業の間に1つ足したいときは、線の真ん中の「＋」を押します。', async (s) => { await s.click(l('途中にノードを挿入', { nth: 1 }), { ms: 900 }); await s.settle(400) }],
        ['足した作業は「品質を確かめる」です。ロールを「品質管理」に変えます。', async (s) => { await name(s, '品質を確かめる'); await s.choose(c('main select', { nth: 1 }), '品質管理'); await s.click(save); await s.settle(300) }],
        ['位置がずれてきたら、「整形」を押します。順番と担当に沿って並び直します。', async (s) => { await s.click(button('整形'), { ms: 900 }); await s.settle(500); await s.click(c('.react-flow__controls-fitview'), { ms: 700 }) }],
        ['戻したくなったら、左の矢印を押すと、1つずつ元に戻せます。', async (s) => { await s.click(l('元に戻す'), { ms: 700 }); await s.settle(600); await s.click(l('やり直し')) }],
        ['縦長の資料に載せるときは、「横」を押すと、図が縦向きになります。', async (s) => { await s.click(l('スイムレーンの向き'), { ms: 800 }); await s.settle(700) }],
        ['もう一度押すと、横向きに戻ります。', async (s) => { await pause(600)(s); await s.click(l('スイムレーンの向き')); await s.settle(500) }],
        ['気づいたことは、「メモ」を押して、付箋で残します。', async (s) => { await s.click(button('メモ（付箋）'), { ms: 700 }); await s.settle(300); await s.fill(l('メモを入力'), '数え直しが週に2回ほど起きる', 70) }],
        ['作業の無い担当の帯は、次に図を開いたとき、自動で隠れます。「ロール」のボタンから、また出せます。', async (s) => { await s.click(button('縮小'), { ms: 700 }); await s.settle(600); await s.ring(t('ロール', { tag: 'main button', nth: 0 })) }],
      ],
    },
    {
      title: 'AIで下書きを作る',
      video: [
        ['いちから描く代わりに、AIに下書きを作ってもらうこともできます。', async (s, ctx) => { await s.open(`${ctx.base}/flows/${ctx.asis}`) }],
        ['図を開いて「AIで生成」を押し、「自然言語」を選びます。', async (s) => { await s.click(t('AIで生成', { tag: 'main button' }), { ms: 900 }); await pause(600)(s); await s.click(t('自然言語', { exact: true, tag: '[role="dialog"] button' }), { ms: 700 }); await s.look(dialog, 1.35) }],
        ['業務のやり方を、人に説明するように、文章で書きます。', async (s) => { await s.fill(c('[role="dialog"] textarea'), '荷物が届いたら、倉庫の担当が納品書と数を照らし合わせる。合っていれば基幹システムに登録する。', 45) }],
        ['「誰が、いつ、何をするか」を入れると、担当ごとに分かれやすくなります。', async (s) => { await s.ring(c('[role="dialog"] textarea')) }],
        ['使うAIのモデルは、下の欄で選べます。', async (s) => { await s.ring(t('使うAIモデル', { nth: 0 })) }],
        ['「生成」を押すと、担当と作業と矢印が、この図に追加されます。', async (s) => { await s.ring(t('生成', { exact: true, tag: '[role="dialog"] button' })) }],
        ['できあがりは、あくまで下書きです。実際の業務と合っているか、必ず確かめてください。', async (s) => { await s.look(null); await s.press('Escape'); await s.trace([node('在庫数を目視確認'), node('上長承認')], { ms: 900, stay: 700 }) }],
      ],
    },
    {
      title: '業務の中身を書き足す',
      video: [
        ['図に入りきらないことは、「個別定義」に書き足します。', async (s, ctx) => { await s.press('Escape'); await s.open(`${ctx.base}/flows/${ctx.asis}`) }],
        ['ここからは、先ほどの発注業務で見ていきます。「個別定義」を押します。', async (s) => { await s.ring(t('個別定義', { tag: 'main button' })); await pause(1800)(s); await s.click(t('個別定義', { tag: 'main button' })); await s.ring(null) }],
        ['目的や担当、いつ始まるか、どのくらいの頻度かを、まとめて書けます。', async (s) => { await s.trace([t('目的（なぜ必要か）'), t('担当（主担当）'), t('トリガー（いつ始まるか）'), t('頻度', { exact: true })], { ms: 600, stay: 350 }) }],
        ['「フロー図から取り込む」を押すと、図にある手順や担当が自動で入ります。', async (s) => { await s.ring(t('フロー図から取り込む', { tag: 'main button' })) }],
        ['手で書いた手順は上書きされます。先に取り込んでから、書き足してください。', async (s) => { await s.scroll(t('DO（手順', { nth: 0 }), 700, 1400) }],
        ['例外のときの対応や、口頭だけの決まりごとも、残しておきましょう。', async (s) => { await s.ring(t('例外処理（イレギュラー時の対応）')); await pause(1800)(s); await s.ring(t('暗黙知メモ（口頭ルール・勘どころ）')) }],
        ['担当の人が休んだときに、いちばん役に立つのが、この部分です。', async (s) => { await s.trace([t('例外処理（イレギュラー時の対応）'), t('暗黙知メモ（口頭ルール・勘どころ）')], { ms: 800 }) }],
        ['隣の「情報の地図」は、誰がどの情報を作り、使うかの表です。', async (s) => { await s.click(t('情報の地図', { tag: 'main button' }), { ms: 800 }); await s.settle(400) }],
        ['縦に情報、横に担当が並びます。作成や参照の記号を押して、印を付けます。', async (s) => { await s.trace([c('main tbody tr', { nth: 0 }), c('main tbody tr', { nth: 3 }), c('main thead th', { nth: 1 }), c('main thead th', { nth: 3 })], { ms: 550, stay: 250 }) }],
        ['作る担当が1つだけの情報は、「属人化リスク」として知らせます。', async (s) => { await s.look(t('属人化リスク', { nth: 0 }), 1.6, { at: [0.6, 5] }); await s.ring(t('属人化リスク', { nth: 0 })) }],
        ['試しに、購買部にも「作成」を付けると、今度は「二重管理」と出ます。', async (s) => { await pause(900)(s); await s.click(t('C', { exact: true, tag: 'main tbody button', nth: 1 }), { ms: 800 }); await s.ring(t('二重管理・転記リスク', { nth: 0 })) }],
        ['同じ情報を2か所で作っていると、食い違いが起きやすくなります。', async (s) => { await s.trace([t('C', { exact: true, tag: 'main tbody button', nth: 0 }), t('C', { exact: true, tag: 'main tbody button', nth: 1 })], { ms: 800 }) }],
      ],
    },
    {
      title: '画面や、細かい図とつなぐ',
      video: [
        ['作業は、システムの画面や、もっと細かい図ともつなげます。', openFlow('tobe')],
        ['作業を押して、設定の中の「画面を紐づける」を押します。', async (s) => { await s.click(node('確認・承認'), { ms: 900 }); await s.look(t('画面を紐づける', { tag: 'button' }), 1.7); await s.click(t('画面を紐づける', { tag: 'button' }), { ms: 700 }); await s.settle(300) }],
        ['登録してある画面から、この作業で使うものを選びます。', async (s) => { await s.click(t('/orders/approve', { tag: 'main button' }), { ms: 900 }); await s.settle(300) }],
        ['「保存」を押すと、図の作業に画面の名前が出ます。', async (s) => { await s.look(null); await s.click(save, { ms: 400 }); await s.settle(400); await s.look(node('確認・承認'), 2.2) }],
        ['名前にマウスを重ねると、その画面の画像を、その場で確かめられます。', async (s) => { await s.point(t('/orders/approve', { tag: '.react-flow__node span' })) }],
        ['開発の人と話すときに、どの画面のことかが、すぐに伝わります。', async (s) => { await s.moveTo(s.position.x + 60, s.position.y + 2, 1500) }],
        ['1つの作業が大きすぎるときは、右クリックで「詳細フロー作成」を選びます。', async (s) => { await s.look(null); await s.click(node('受注見込みを未来ERPへ'), { button: 'right', ms: 600 }); await pause(700)(s); await s.ring(t('詳細フロー作成')) }],
        ['先ほどの確認と承認の作業には、もう作ってあります。開いてみましょう。', async (s) => { await s.press('Escape'); await s.ring(null); await s.click(node('確認・承認'), { button: 'right', ms: 600 }); await pause(600)(s); await s.click(t('詳細フローを開く')); await s.settle(900); await full(s) }],
        ['その作業だけの図が、別に開きます。全体の図は、すっきりしたままです。', async (s) => { await s.look(node('数量を確かめる'), 1.5); await s.trace([node('発注案が届く'), node('数量を確かめる'), node('例外の数量だけを直す')], { ms: 700, stay: 500 }) }],
        ['ここでは、10万円以上のときだけ、部長が承認することが分かります。', async (s) => { await s.look(node('10万円以上か'), 1.6); await s.trace([node('10万円以上か'), node('部長が承認する')], { ms: 900, stay: 700 }) }],
        ['図どうしの親子の関係は、一覧の「親子マップ」で見渡せます。', async (s, ctx) => { await s.look(null); await s.open(`${ctx.base}/flows/hierarchy`) }],
      ],
    },
    {
      title: '共有する',
      video: [
        ['図ができたら、関係者に見てもらいましょう。', async (s, ctx) => { await s.open(`${ctx.base}/flows/${ctx.asis}`) }],
        ['「共有」を押すと、見るだけのリンクを発行できます。', async (s) => { await s.click(button('共有'), { ms: 900 }); await s.settle(300) }],
        ['「一般公開」は、リンクを知っていれば、誰でも見られます。', async (s) => { await s.look(dialog, 1.6); await s.ring(t('一般公開', { tag: '[role="dialog"] button' })) }],
        ['社内の業務なら、「組織メンバーのみ」を選ぶと安心です。', async (s) => { await s.click(t('組織メンバーのみ', { tag: '[role="dialog"] button' }), { ms: 800 }); await s.ring(t('組織メンバーのみ', { tag: '[role="dialog"] button' })) }],
        ['発行したリンクは、後から無効にすることもできます。', async (s) => { await s.click(t('共有リンクを発行', { tag: 'button' })); await s.settle(300); await s.ring(t('共有リンクを無効化', { tag: 'button' })) }],
        ['資料に貼るときは、「画像出力」で、画像として保存します。', async (s) => { await s.press('Escape'); await s.look(null); await s.ring(t('画像出力(PNG)', { tag: 'main button' })) }],
      ],
    },
    {
      title: 'うまく描くコツ',
      video: [
        ['最後に、うまく描くコツを3つ紹介します。', null],
        ['1つめは、1枚に詰め込みすぎないこと。大きな作業は、詳細フローに分けます。', async (s) => { await s.board({ title: 'うまく描くコツ', items: tips, shown: 0 }); await s.board({ title: 'うまく描くコツ', items: tips, shown: 1 }) }],
        ['2つめは、現状と理想を混ぜないこと。「ASIS」と「TOBE」で、図を分けます。', async (s) => { await s.board({ title: 'うまく描くコツ', items: tips, shown: 2 }) }],
        ['3つめは、思い込みで描かないこと。現場の人に見せて、その場で直します。', async (s, ctx) => { await s.board({ title: 'うまく描くコツ', items: tips, shown: 3 }); await s.open(`${ctx.base}/flows/compare?asis=${ctx.asis}`) }],
        ['現状とあるべき姿の2枚がそろうと、上下に並べて比べられます。', async (s) => { await s.hideBoard(); await s.trace([c('.react-flow', { nth: 0 }), c('.react-flow', { nth: 1 })], { ms: 900, stay: 600 }) }],
        ['なくなる作業や、担当が変わる作業が、取り組むべき課題です。', async (s) => { await s.look(node('発注書をFAXで送信'), 1.8); await s.ring(node('発注書をFAXで送信')) }],
        ['見つけた課題は、「GAP」の画面に登録して、次の検討に進めます。', async (s) => { await s.look(null); await s.ring(t('GAP（課題）', { exact: true, tag: 'aside a, aside button, nav a, nav button' })) }],
        ['業務フローの説明は、以上です。身近な業務から、1枚描いてみてください。', async (s) => { await s.ring(null) }],
      ],
    },
  ],
}
