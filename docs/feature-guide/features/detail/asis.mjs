import { button, c, dialog, dialogButton, go, l, pause, points, ring, t } from '../dsl.mjs'

const uses = points('ASIS管理を使う場面', ['現場から聞き取ったことを、まとめて残す', 'どの業務に困りごとが多いのか、見渡す', '今のやり方と、目指す姿を比べる'])
const tips = points('うまく使うコツ', ['良いか悪いかを決める前に、事実を集める', '聞いたその日に、メモへ残す'])

const heading = (text) => t(text, { tag: 'main h2' })
/** 業務フローのカード（図の名前）。 */
const card = (name) => t(name, { tag: 'main .group button' })
/** 現状メモの表。 */
const memo = (row, column) => c(`main tbody tr:nth-child(${row}) td:nth-child(${column})`)
/** 現状メモの入力欄（同じ文字を含む説明の印を拾わないよう、例文がぴったり同じものだけ）。 */
const field = (text) => c(`main textarea[placeholder="${text}"], main input[placeholder="${text}"]`)
const form = c('main .max-w-lg')
const head = (text) => t(text, { exact: true, tag: 'main th' })

export default {
  purpose: '今の業務のやり方と、困っていることを1か所に集めます。業務フロー、課題、現場のメモをまとめて見渡せます。',
  // 「対応TOBE」で選ぶ相手（目指す姿の図）を、先に1つ置いておく
  prepare: async (ctx) => {
    const area = (await ctx.get(`/projects/${ctx.id}/sub-projects`)).find((item) => item.name === '検収')
    await ctx.post('/business-flows', { projectId: ctx.id, name: '検収業務（あるべき）', kind: 'TOBE', description: '荷物の到着から在庫の登録まで', subProjectId: area?.id })
  },
  chapters: [
    {
      title: 'ASIS管理でできること',
      video: [
        ['ASIS管理の使い方を、くわしく説明します。', go('/asis')],
        ['「ASIS」は、今の仕事のやり方のことです。', async (s) => { await s.ring(t('ASIS管理', { tag: 'main h1' })) }],
        ['この画面には、今の業務に関わる情報が、1か所に集まっています。', async (s) => { await s.ring(heading('ASIS業務フロー')); await pause(1300)(s); await s.ring(heading('現状のデータ・課題')); await pause(1300)(s); await s.scroll(t('データカタログ', { exact: true }), 900, 700); await s.ring(heading('現状メモ（状態）')) }],
        ['新しいやり方を決める前に、まず今の姿をつかむための場所です。', async (s) => { await s.scroll(t('データカタログ', { exact: true }), -900, 700); await s.trace([card('発注業務（現状）')], { ms: 800 }) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、現場から聞き取ったことを、まとめて残すときです。', uses(1)],
        ['2つめは、どの業務に困りごとが多いのか、見渡すときです。', uses(2)],
        ['3つめは、今のやり方と、目指す姿を比べるときです。', uses(3)],
      ],
    },
    {
      title: '画面の読み方',
      video: [
        ['画面は、上から3つの部分に分かれています。', go('/asis')],
        ['いちばん上は、今の業務フローです。仕事の流れを描いた図が並びます。', async (s) => { await s.ring(heading('ASIS業務フロー')); await pause(2200)(s); await s.point(card('発注業務（現状）'), { ms: 900 }) }],
        ['図は「発注」のように、業務の領域ごとにまとまります。', async (s) => { await s.ring(t('発注', { tag: 'main h3' })); await pause(1600)(s); await s.look(card('発注業務（現状）'), 1.8) }],
        ['領域を足したいときは、右上の「領域を管理」を押します。', async (s) => { await s.look(null); await s.ring(t('領域を管理', { tag: 'main a' })) }],
        ['図が増えてきたら、「階層」で、図どうしの親子の関係を見渡せます。', async (s) => { await s.ring(t('階層', { exact: true, tag: 'main button' })) }],
        ['真ん中は、データと課題です。', async (s) => { await s.look(null); await s.ring(heading('現状のデータ・課題')) }],
        ['「データカタログ」を開くと、今使っている表の説明を確かめられます。', async (s) => { await s.ring(t('データカタログ', { exact: true })); await pause(2600)(s); await s.point(t('開く', { exact: true, tag: 'main a', nth: 0 }), { ms: 800 }) }],
        ['右側には、まだ解決していない課題が、上から5件まで出ます。', async (s) => { await s.ring(t('未解決', { tag: 'main h3 span', nth: -1 })) }],
        ['赤い印が、優先度の高い課題です。', async (s) => { await s.look(c('main ul li', { nth: 0 }), 1.7); await s.ring(t('HIGH', { exact: true, nth: 0 })) }],
        ['いちばん下の「現状メモ」は、図に入りきらないことを書く表です。', async (s) => { await s.look(null); await s.scroll(t('データカタログ', { exact: true }), 900, 900); await s.ring(heading('現状メモ（状態）')) }],
      ],
    },
    {
      title: '今の業務フローを加える',
      video: [
        ['では、届いた品物を確かめる「検収」の業務を、加えてみましょう。', go('/asis')],
        ['右上の「ASISフロー作成」を押します。', async (s) => { await s.ring(button('ASISフロー作成')); await pause(900)(s); await s.click(button('ASISフロー作成')); await s.ring(null); await s.look(dialog, 1.4) }],
        ['名前の終わりに「現状」と付けると、後で見分けやすくなります。', async (s) => { await s.fill(l('仕入先発注（現状）'), '検収業務（現状）', 130) }],
        ['領域は、業務のまとまりです。「検収」を選びます。', async (s) => { await s.click(t('領域を選択', { within: '[role="dialog"]' })); await pause(400)(s); await s.click(t('検収', { exact: true, tag: 'span' })) }],
        ['説明には、どこから始まり、どこで終わるかを書いておきます。', async (s) => { await s.fill(l('このフローの概要'), '荷物の到着から在庫の登録まで', 110) }],
        ['「作成して開く」を押すと、図を描く画面に移ります。', async (s) => { await s.click(dialogButton('作成して開く'), { ms: 700 }); await s.look(null); await s.settle(400) }],
        ['図の描き方は、「業務フロー」の動画で、くわしく説明しています。', async (s) => { await s.ring(t('検収業務（現状）', { nth: 0 })) }],
        ['左のメニューから「ASIS管理」に戻ると、図が1つ増えています。', async (s) => { await s.menu('ASIS管理'); await s.ring(card('検収業務（現状）')) }],
      ],
    },
    {
      title: '目指す姿の図とつなぐ',
      video: [
        ['次に、今の図と、目指す姿の図をつなぎます。', go('/asis')],
        ['「TOBE」は、これから目指すやり方のことです。', async (s) => { await s.look(card('検収業務（現状）'), 1.8, { at: [0.5, 1.5] }); await s.ring(t('対応TOBE', { exact: true, nth: 1 })) }],
        ['「TOBEを選択」の欄から、比べたい相手の図を選びます。', async (s) => { await pause(900)(s); await s.choose(l('対応するTOBEを追加', { nth: 1 }), '検収業務（あるべき）'); await s.settle(200) }],
        ['つなぐと、図の名前の横に「比較」の文字が出ます。', async (s) => { await s.ring(t('比較', { exact: true, nth: 1 })) }],
        ['案がいくつかあるときは、続けて選ぶと、複数の図をつなげます。', async (s) => { await s.ring(l('対応するTOBEを追加', { nth: 1 })) }],
        ['間違えたら、右端の印で外します。外しても、図は消えません。', async (s) => { await s.ring(l('「検収業務（あるべき）」との対応を外す')) }],
        ['つないだ相手は、「業務一覧」の表でも、同じ行に並んで出ます。', async (s) => { await s.trace([card('検収業務（現状）'), t('検収業務（あるべき）', { exact: true, tag: 'main .group span' })], { ms: 900, stay: 700 }) }],
        ['発注業務の「比較」を押すと、上に現状、下に目指す姿が並びます。', async (s) => { await s.look(null); await s.click(t('比較', { exact: true, nth: 0 }), { ms: 800 }); await s.settle(500) }],
      ],
    },
    {
      title: '課題を確かめる',
      video: [
        ['続いて、課題を見ていきます。', go('/asis')],
        ['ここに出るのは、「GAP」の画面に登録した、未解決の課題です。', async (s) => { await s.look(c('main ul li', { nth: 1 }), 1.7); await s.ring(t('課題（GAP）', { tag: 'main h3 span' })) }],
        ['「GAP」は、今のやり方と、目指す姿との差のことです。', async (s) => { await s.trace([c('main ul li', { nth: 1 }), c('main ul li', { nth: 2 })], { ms: 900, stay: 600 }) }],
        ['いちばん上には、転記ミスが月に3件から5件起きている、とあります。', async (s) => { await s.ring(c('main ul li', { nth: 0 })) }],
        ['件数や時間が書いてあると、どれから直すかを決めやすくなります。', async (s) => { await s.ring(c('main ul li', { nth: 1 })) }],
        ['数字がない課題は、「月に何回くらいですか」と、現場に聞いてみます。', async (s) => { await s.look(c('main ul li', { nth: 3 }), 1.7); await s.ring(c('main ul li', { nth: 2 })) }],
        ['右上の「開く」を押すと、課題の一覧に移ります。', async (s) => { await s.look(null); await s.click(t('開く', { exact: true, tag: 'main a', nth: 1 }), { ms: 800 }); await s.settle(400) }],
        ['内容を書き足したり、解決済みに変えたりするのは、この画面です。', async (s) => { await s.trace([c('main tbody tr', { nth: 0 }), c('main tbody tr', { nth: 1 })], { ms: 900, stay: 500 }) }],
      ],
    },
    {
      title: '現状メモを書く',
      video: [
        ['ここからは、現状メモを書いてみましょう。', async (s, ctx) => { await s.open(`${ctx.base}/asis`); await s.scroll(t('データカタログ', { exact: true }), 1200, 60) }],
        ['1つの項目を1行にして、現状と、課題と、制約を分けて書きます。', async (s) => { await s.trace([head('項目'), head('現状'), head('課題・痛み'), head('制約')], { ms: 350, stay: 200 }) }],
        ['「在庫確認」の行には、画面を見ながら手で書き写している、とあります。', async (s) => { await s.look(memo(2, 3), 1.7, { at: [0.6, 0] }); await s.ring(memo(1, 3)) }],
        ['制約は、変えたくても、すぐには変えられない事情のことです。', async (s) => { await s.look(memo(2, 5), 1.7, { at: [0.2, 0] }); await s.ring(memo(1, 5)) }],
        ['制約を先に知っておくと、できない案を考える手間が減ります。', async (s) => { await s.trace([memo(1, 5), memo(2, 5), memo(3, 5)], { ms: 700, stay: 500 }) }],
        ['「行を追加」を押して、検収の様子を加えます。', async (s) => { await s.look(null); await s.click(button('行を追加'), { ms: 700 }); await s.look(form, 1.45) }],
        ['項目は「検収」です。現状には、今のやり方をそのまま書きます。', async (s) => { await s.fill(field('項目'), '検収', 90); await s.fill(field('現状'), '納品書と品物を、倉庫で1つずつ照らし合わせる', 55) }],
        ['困っていることは「課題・痛み」に、時間や回数を入れて書きます。', async (s) => { await s.fill(field('課題・痛み'), '照合に1日30分。数え直しが週に2回ある', 90) }],
        ['分からない欄は、空のままでかまいません。聞けたら書き足します。', async (s) => { await s.ring(field('制約')); await pause(1800)(s); await s.ring(field('メモ')) }],
        ['外側を押すと、保存せずに閉じます。書き終えたら、先に保存しましょう。', async (s) => { await s.ring(button('保存')) }],
        ['「保存」を押すと、表の終わりに、「検収」の行が1つ増えます。', async (s) => { await s.ring(null); await s.click(button('保存'), { ms: 350 }); await s.look(null); await s.ring(c('main tbody tr', { nth: -1 })) }],
        ['直したいときは、行を押すと、同じ入力の画面が開きます。', async (s) => { await s.click(c('main tbody tr', { nth: -1 }), { ms: 600 }); await pause(900)(s); await s.click(button('キャンセル'), { ms: 450 }) }],
      ],
    },
    {
      title: 'うまく使うコツ',
      video: [
        ['最後に、うまく使うコツを2つ紹介します。', null],
        ['1つめは、良いか悪いかを決める前に、事実を集めることです。', async (s) => { await tips(0)(s); await tips(1)(s) }],
        ['件数や、かかる時間、使っている帳票などです。意見とは分けて書きます。', pause(3000)],
        ['2つめは、聞いたその日に残すことです。短いメモで十分です。', tips(2)],
        ['メモがたまったら、大事なものを「GAP」に登録し、図にも書き足します。', async (s) => { await s.hideBoard(); await s.ring(t('GAP（課題）', { exact: true, tag: 'aside a, aside button, nav a, nav button' })) }],
        ['ASIS管理の説明は、以上です。まずはメモを1行、書いてみてください。', ring(button('行を追加'))],
      ],
    },
  ],
}
