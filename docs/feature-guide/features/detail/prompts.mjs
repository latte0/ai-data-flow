import { c, go, l, pause, points, ring, t } from '../dsl.mjs'

const uses = points('プロンプト設定を使う場面', ['答えを、自社の言葉づかいに合わせる', 'AIの費用をおさえる', '答えの質を上げる'])
const tips = points('うまく使うコツ', ['一度に変えるのは、1か所だけ', '前と後で、同じ文章を使って比べる', '費用も、いっしょに確かめる'])

const PAGE = '/rag/settings?key=requirement-parse'
/** 左の一覧にある、機能の名前。 */
const item = (name) => t(name, { exact: true, tag: 'main nav button span span' })
const model = c('main [role=combobox]', { nth: 0 })
const option = (nth) => c('[role="option"]', { nth })
const prompt = c('#prompt-system-prompt')
const history = t('変更履歴', { exact: true, tag: 'main aside h2' })
const versions = c('main aside li')
/** 前の版の「プロンプトを確認」。 */
const older = c('main aside summary', { nth: -1 })
/** 前の版の、指示の文章（閉じている版の文章も中にあるので、いちばん下を指す）。 */
const olderText = c('main aside pre', { nth: -1 })
const save = t('新しい版として保存', { exact: true, tag: 'main button' })
const reset = t('既定値へ戻す', { exact: true, tag: 'main button' })
const unsaved = t('未保存の変更があります', { exact: true })
/** 指示の欄の中だけを、上下に動かす（0 = 先頭、1 = 終わり）。 */
const slide = (s, ratio) => s.frame.evaluate((part) => {
  const node = document.querySelector('#prompt-system-prompt')
  node.scrollTo({ top: (node.scrollHeight - node.clientHeight) * part, behavior: 'smooth' })
}, ratio)
/** 保存や取り消しの後に、画面の先頭へ戻る。 */
const top = (s) => s.scroll(versions, -2500, 700)

export default {
  purpose: 'AIに渡す指示の文章と、使うAIの種類を、機能ごとに決めます。読み方から、直し方、前の内容への戻し方まで説明します。',
  chapters: [
    {
      title: 'プロンプト設定でできること',
      video: [
        ['プロンプト設定の使い方を、くわしく説明します。', go(PAGE)],
        ['プロンプトとは、AIに渡す指示の文章のことです。', async (s) => { await s.point(prompt, { ms: 900, dy: 0.2 }); await s.ring(prompt) }],
        ['この画面では、機能ごとに、指示の文章とAIの種類を決めます。', async (s) => { await s.trace([item('要求定義変換'), model, prompt], { ms: 700, stay: 400 }) }],
        ['初めから使える内容が入っています。変えなくてもかまいません。', async (s) => { await s.ring(item('要求定義変換')) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、AIの答えを、自社の言葉づかいに合わせたいときです。', uses(1)],
        ['2つめは、AIの費用をおさえたいときです。', uses(2)],
        ['3つめは、答えの質を上げたいときです。', uses(3)],
      ],
    },
    {
      title: '画面の読み方',
      video: [
        ['では、画面の読み方から見ていきましょう。', async (s, ctx) => { await s.open(ctx.base) }],
        ['左のメニューから「プロンプト設定」を開きます。', async (s) => { await s.menu('プロンプト設定') }],
        ['左に並ぶのは、AIを使う機能です。種類ごとに分かれています。', async (s) => { await s.trace([item('要求定義変換'), item('ナレッジグラフ抽出')], { ms: 900, stay: 600 }) }],
        ['「要求定義変換」は、話し言葉の文章から、要求を作る機能です。', async (s) => { await s.click(item('要求定義変換'), { ms: 800 }); await s.ring(item('要求定義変換')) }],
        ['名前の下の小さな文字は、いま使っているAIの種類です。', async (s) => { await s.look(item('要求定義変換'), 1.7, { at: [1, 4] }); await s.point(item('要求定義変換'), { dy: 2.4, ms: 700 }) }],
        ['真ん中で、選んだ機能の設定を読み、書き換えます。', async (s) => { await s.look(null); await s.trace([model, prompt], { ms: 700, stay: 500 }) }],
        ['右の「変更履歴」には、これまでに保存した内容が残ります。', ring(history)],
        ['いちばん上の版が、いま使われているものです。', ring(versions)],
      ],
    },
    {
      title: 'AIの種類を選ぶ',
      video: [
        ['まず、AIの種類を変えてみます。画面では、モデルと呼びます。', go(PAGE)],
        ['「Claudeモデル」の欄を押すと、選べるモデルが並びます。', async (s) => { await s.ring(model); await pause(700)(s); await s.click(model, { ms: 600 }); await s.ring(null) }],
        ['名前の横に特徴、かっこの中に料金の目安が出ます。', async (s) => { await s.trace([option(0), option(2), option(4)], { ms: 700, stay: 500 }) }],
        ['料金は2つ並びます。左がAIの読む分、右がAIの書く分です。', async (s) => { await s.trace([option(4), option(2)], { ms: 700, stay: 500 }) }],
        ['文章を短くまとめるような仕事は、安いモデルから試しましょう。', async (s) => { await s.trace([option(0)], { ms: 900 }) }],
        ['仕上がりに満足できなければ、もっと性能の高いモデルに変えます。', async (s) => { await s.trace([option(4)], { ms: 900 }) }],
        ['ここでは、いまと違うモデルを選びます。', async (s) => { await s.click(option(2), { ms: 900 }); await s.settle(200) }],
        ['モデルによっては、データの保管の注意が、すぐ下に出ます。', async (s) => { await s.ring(t('金額は100万トークンあたり')) }],
        ['「未保存の変更があります」と出ている間は、前の設定で動きます。', async (s) => { await s.point(unsaved, { ms: 900 }); await s.ring(unsaved) }],
      ],
    },
    {
      title: '指示の文章を読む',
      video: [
        ['続いて、指示の文章の読み方です。', async (s, ctx) => { await s.open(ctx.base + PAGE) }],
        ['「システムプロンプト」の欄に、AIへの指示が入っています。', ring(prompt)],
        ['初めの所には、AIの役割と、頼みたい仕事が書いてあります。', async (s) => { await s.look(prompt, 1.7, { at: [0.4, 0.6] }); await s.point(t('システムプロンプト', { exact: true, tag: 'main label' }), { dx: 1.4, dy: 2.6, ms: 700 }) }],
        ['英語や記号が並んだ所は、答えの形を決める部分です。', async (s) => { await slide(s, 0.25); await s.point(t('システムプロンプト', { exact: true, tag: 'main label' }), { dx: 1.2, dy: 9, ms: 900 }) }],
        ['ここを変えると、結果を画面に出せなくなることがあります。', async (s) => { await s.point(t('システムプロンプト', { exact: true, tag: 'main label' }), { dx: 1.6, dy: 13, ms: 1100 }) }],
        ['いちばん下に「注意点」があります。守ってほしい決まりの一覧です。', async (s) => { await slide(s, 1); await s.point(t('システムプロンプト', { exact: true, tag: 'main label' }), { dx: 0.9, dy: 20.5, ms: 1100 }) }],
        ['決まりを足すときは、この一覧の終わりに書くと、分かりやすくなります。', async (s) => { await pause(900)(s); await s.look(null); await s.ring(prompt) }],
        ['機能によっては、欄の下に「利用できる変数」が出ます。', async (s) => { await s.click(item('KPI候補生成'), { ms: 800 }); await s.settle(200); await s.point(t('利用できる変数'), { dx: 0.2, ms: 700 }); await s.ring(t('利用できる変数')) }],
        ['かっこで囲まれた英語は、実行のときに中身と入れ替わります。消さないでください。', async (s) => { await s.trace([c('main section li code', { nth: 0 }), c('main section li code', { nth: 1 })], { ms: 700, stay: 500 }) }],
      ],
    },
    {
      title: '決まりを足して、保存する',
      video: [
        ['では、決まりを1つ足して、保存してみましょう。', async (s, ctx) => { await s.open(ctx.base + PAGE) }],
        ['足すのは、専門用語に短い説明を付ける、という決まりです。', async (s) => { await s.append(prompt, '\n5. 専門用語には、短い説明を付ける', 95) }],
        ['1つの行に、1つの決まりを書くと、後で見直しやすくなります。', async (s) => { await s.ring(prompt) }],
        ['保存する前に、打ち間違いが無いかを読み返してください。', async (s) => { await s.trace([unsaved], { ms: 900 }) }],
        ['書けたら、右下の「新しい版として保存」を押します。', async (s) => { await s.point(save, { ms: 700 }); await s.ring(save); await pause(700)(s); await s.click(save); await s.ring(null); await s.settle(300) }],
        ['新しい番号の版ができ、次の実行から使われます。', async (s) => { await top(s); await pause(400)(s); await s.ring(versions) }],
        ['左の一覧には「カスタム」と付き、変えた機能だと分かります。', async (s) => { await s.point(t('カスタム', { exact: true, nth: 0 }), { ms: 800 }); await s.ring(t('カスタム', { exact: true, nth: 0 })) }],
        ['この設定は、プロジェクトの全員に効きます。', async (s) => { await s.ring(item('要求定義変換')) }],
        ['何を、なぜ変えたかを、ほかの人にも伝えておきましょう。', async (s) => { await s.trace([versions], { ms: 900 }) }],
      ],
    },
    {
      title: '前の内容に戻す',
      video: [
        ['結果が思うようにならないときは、前の内容に戻せます。', async (s, ctx) => { await s.open(ctx.base + PAGE); await s.find(older, { timeout: 15000 }) }],
        ['「変更履歴」で、前の版の「プロンプトを確認」を押します。', async (s) => { await s.ring(older); await pause(800)(s); await s.click(older, { ms: 700 }); await s.ring(null) }],
        ['すると、そのときの指示の文章が出ます。', async (s) => { await s.ring(olderText) }],
        ['この文章を写し、真ん中の欄に貼って保存すると、元に戻ります。', async (s) => { await s.trace([olderText, prompt], { ms: 1000, stay: 700 }) }],
        ['押すだけで前の版に戻るボタンは、いまはありません。', async (s) => { await s.ring(history) }],
        ['最初の状態に戻すときは、左下の「既定値へ戻す」を押します。', async (s) => { await s.point(reset, { ms: 800 }); await s.ring(reset); await pause(700)(s); await s.click(reset); await s.ring(null) }],
        ['「既定値を有効化」を押すと、指示もモデルも、最初の内容になります。', async (s) => { const ok = t('既定値を有効化', { exact: true, tag: 'main button' }); await s.point(ok, { ms: 700 }); await s.ring(ok); await pause(1500)(s); await s.click(ok); await s.ring(null); await s.settle(300) }],
        ['それまでの版は消えません。後から読み返せます。', async (s) => { await top(s); await pause(600)(s); await s.trace([c('main aside li', { nth: 0 }), c('main aside li', { nth: 1 })], { ms: 700, stay: 400 }) }],
      ],
    },
    {
      title: 'うまく使うコツ',
      video: [
        ['最後に、うまく使うコツです。', go('/requirements')],
        ['1つめは、一度に変えるのを、1か所だけにすることです。', tips(1)],
        ['2つめは、変える前と後で、同じ文章を使って比べることです。', tips(2)],
        ['3つめは、「AI使用量」の画面で、費用も確かめることです。', tips(3)],
        ['この画面は、AIを使う小さな画面からも開くことができます。', async (s) => { await s.hideBoard(); await s.click(t('AIで生成', { tag: 'main button' }), { ms: 700 }); await s.click(c('[role="dialog"] textarea'), { ms: 400 }) }],
        ['「プロンプトを編集」を押すと、その機能の設定が開きます。', async (s) => { await s.point(t('プロンプトを編集'), { ms: 800 }); await s.ring(t('プロンプトを編集')) }],
        ['指示の文章には、個人の情報や秘密の情報を書かないでください。', async (s, ctx) => { await s.open(ctx.base + PAGE); await s.ring(prompt) }],
        ['プロンプト設定の説明は、以上です。まずは1つ、指示を読んでみてください。', async (s) => { await s.trace([item('要求定義変換')], { ms: 900 }); await s.ring(item('要求定義変換')) }],
      ],
    },
  ],
}
