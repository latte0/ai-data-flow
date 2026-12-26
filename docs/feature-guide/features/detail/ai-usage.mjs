import { c, go, pause, points, ring, t } from '../dsl.mjs'

const uses = points('AI使用量を使う場面', ['今月の費用の見当をつける', '費用の大きい機能を見つける', '設定を変えた効果を確かめる'])

const card = (text) => t(text, { exact: true, tag: 'main div', nth: 0 })
const month = t('今月', { exact: true, tag: 'main button' })
const all = t('全期間', { exact: true, tag: 'main button' })
const heading = (text) => t(text, { exact: true, tag: 'main h2' })
const area = (text) => t(text, { exact: true, tag: 'main td' })
const settings = t('AI抽出の設定', { tag: 'main h2' })
const extract = t('AI 抽出（要約', { tag: 'main label span' })
const image = t('OCR / 画像解析', { tag: 'main label span' })
const toSettings = async (s) => { await s.scroll(c('main h2', { nth: 0 }), 3000, 900) }

export default {
  purpose: 'AIをどれだけ使い、いくらくらいかかったかを確かめます。数字の読み方から、費用のおさえ方まで説明します。',
  chapters: [
    {
      title: 'AI使用量でできること',
      video: [
        ['AI使用量の使い方を、くわしく説明します。', go('/ai-usage')],
        ['AIは、使った量に応じて費用がかかります。', async (s) => { await s.trace([card('入力トークン'), card('出力トークン'), card('合計トークン')], { ms: 550, stay: 250 }) }],
        ['この画面では、その量とおおよその費用を、プロジェクトごとに見られます。', async (s) => { await s.trace([card('概算コスト')], { ms: 900 }); await s.ring(card('概算コスト')) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、今月の費用が、どのくらいになりそうかを知るときです。', uses(1)],
        ['2つめは、費用の大きい機能を、見つけるときです。', uses(2)],
        ['3つめは、設定を変えて、費用が減ったかを確かめるときです。', uses(3)],
      ],
    },
    {
      title: '上の数字を読む',
      video: [
        ['では、上に並ぶ数字から見ていきましょう。', async (s, ctx) => { await s.open(ctx.base) }],
        ['左のメニューから「AI使用量」を開きます。', async (s) => { await s.menu('AI使用量') }],
        ['「トークン」は、AIが読み書きする文字の量を、数える単位です。', async (s) => { await s.look(card('出力トークン'), 1.6, { at: [0.5, 2] }); await s.ring(card('合計トークン')) }],
        ['「入力トークン」は、AIに渡した文章の量です。', async (s) => { await s.point(card('入力トークン'), { dx: 0.3, ms: 800 }); await s.ring(card('入力トークン')) }],
        ['「出力トークン」は、AIが書いた文章の量です。', async (s) => { await s.point(card('出力トークン'), { dx: 0.3, ms: 800 }); await s.ring(card('出力トークン')) }],
        ['「概算コスト」は、費用の目安です。単位は、アメリカのドルです。', async (s) => { await s.look(null); await s.ring(card('概算コスト')) }],
        ['正確な金額は、AIの会社の請求で確かめてください。', async (s) => { await s.trace([card('概算コスト')], { ms: 900 }) }],
        ['初めは今月分です。「全期間」を押すと、これまでの合計になります。', async (s) => { await s.ring(month); await pause(1300)(s); await s.click(all, { ms: 700 }); await s.ring(all) }],
      ],
    },
    {
      title: 'どこで使っているかを見る',
      video: [
        ['次に、どこで使っているかを見ます。', go('/ai-usage')],
        ['「機能領域別」では、どの機能で使ったかが分かります。', async (s) => { await s.ring(heading('機能領域別')); await pause(1200)(s); await s.trace([area('ナレッジ抽出'), area('KPI生成')], { ms: 600 }) }],
        ['右の「概算コスト」を見比べると、見直す所を選びやすくなります。', async (s) => { await s.trace([c('main table:last-of-type tbody tr:first-child td:nth-child(5)', { nth: 1 }), c('main table:last-of-type tbody tr:last-child td:nth-child(5)', { nth: 1 })], { ms: 900, stay: 500 }) }],
        ['「モデル別」は、AIの種類ごとの内訳です。', ring(heading('モデル別'))],
        ['「直近の呼び出し」には、いつ、どの機能で使ったかが並びます。', async (s) => { await s.scroll(heading('モデル別'), 420, 900); await s.ring(heading('直近の呼び出し')) }],
        ['急に費用が増えたときは、ここで何が動いたかを調べます。', async (s) => { await s.trace([c('main li', { nth: 0 }), c('main li', { nth: 4 })], { ms: 900, stay: 500 }) }],
      ],
    },
    {
      title: '費用をおさえる設定',
      video: [
        ['画面のいちばん下で、費用をおさえる設定ができます。', async (s, ctx) => { await s.open(`${ctx.base}/ai-usage`); await toSettings(s) }],
        ['ここで決めるのは、資料を取り込むときの、AIの使い方です。', async (s) => { await s.ring(settings) }],
        ['「AI抽出」は、要約や、言葉どうしの関係を、AIに作らせる設定です。', async (s) => { await s.look(extract, 1.6, { at: [0.3, 1.5] }); await s.ring(extract) }],
        ['外すと、元の文章だけが残り、その分の費用はかかりません。', async (s) => { await s.trace([c('main input[type="checkbox"]', { nth: 0 })], { ms: 900 }) }],
        ['その下は、画像や、紙を読み取った資料の文字を、AIに読ませる設定です。', async (s) => { await s.point(c('main input[type="checkbox"]', { nth: 1 }), { ms: 800 }); await s.ring(image) }],
        ['使うモデルも選べます。料金の安いモデルなら、費用は下がります。', async (s) => { await s.point(t('抽出に使うモデル', { nth: 0 }), { ms: 800 }); await s.ring(t('抽出に使うモデル', { nth: 0 })) }],
        ['変えたその場で保存され、プロジェクトの全員に効きます。', async (s) => { await s.look(null); await s.ring(settings) }],
      ],
    },
    {
      title: '見直すときのコツ',
      video: [
        ['最後に、費用を見直すときのコツです。', go('/ai-usage')],
        ['変える前に、いまの数字を控えておくと、効果を比べられます。', ring(card('概算コスト'))],
        ['一度に1つだけ変えて、仕上がりが落ちていないかも確かめましょう。', async (s) => { await s.trace([area('ナレッジ抽出'), area('KPI生成')], { ms: 900, stay: 500 }) }],
        ['機能ごとのモデルは、「プロンプト設定」の画面で変えられます。', async (s) => { await s.ring(t('プロンプト設定', { exact: true, tag: 'aside a, aside button, nav a, nav button' })) }],
        ['AI使用量の説明は、以上です。今月の数字を、一度見てみてください。', async (s) => { await s.point(month, { ms: 900 }); await s.ring(month) }],
      ],
    },
  ],
}
