import { button, c, dialog, dialogButton, l, pause, points, ring, t } from '../dsl.mjs'

const uses = points('AI精度指標を使う場面', ['AIを入れる前に、合格の基準を決める', '調子が落ちていないかを見る', 'このまま使うか、直すかを話し合う'])

const forecast = t('需要予測精度（MAPE）', { exact: true })
const mine = t('AI提案採用率', { exact: true, tag: 'main li span' })
const system = c('main select', { nth: 0 })
const number = (nth) => c('[role="dialog"] input[type="number"]', { nth })
const ai = t('AIで生成', { tag: 'main button' })
const create = t('AIでKPIを作成', { tag: '[role="dialog"] button' })

/** 一覧が出そろうまで待ってから始める（読み込みの途中で欄が作り直されるため）。 */
const start = async (s, ctx) => { await s.open(`${ctx.base}/ai-accuracy`); await s.find(forecast, { timeout: 15000 }); await s.settle(300) }

export default {
  purpose: 'AIがどれだけ正しく動いているかを、数字で見守ります。数字の読み方から、追加のしかた、更新のしかたまで説明します。',
  chapters: [
    {
      title: 'AI精度指標でできること',
      video: [
        ['AI精度指標の使い方を、くわしく説明します。', start],
        ['AIの答えは、いつも正しいとは限りません。', async (s) => { await s.trace([forecast, t('発注案 無修正承認率')], { ms: 800 }) }],
        ['そこで、どのくらい当たっているかを、数字で見守ります。', async (s) => { await s.look(forecast, 1.7, { at: [0, 1.5] }); await s.ring(t('基準 35', { nth: 0 })) }],
        ['使う場面は、大きく3つあります。', async (s) => { await uses(0)(s); await s.look(null) }],
        ['1つめは、AIを入れる前に、合格の基準を決めるときです。', uses(1)],
        ['2つめは、使い始めてから、調子が落ちていないかを見るときです。', uses(2)],
        ['3つめは、このまま使うか、直すかを話し合うときです。', uses(3)],
      ],
    },
    {
      title: '指標の読み方',
      video: [
        ['では、指標の読み方から見ていきましょう。', async (s, ctx) => { await s.open(ctx.base) }],
        ['左のメニューから「AI精度指標」を開きます。', async (s) => { await s.menu('AI精度指標') }],
        ['これは、売れる量の予測が、実績とどれだけずれたかの指標です。', async (s) => { await s.ring(forecast); await pause(1500)(s); await s.look(forecast, 1.9, { at: [0, 1.5] }) }],
        ['左の「運用中」は使っている指標、「下書き」はまだの指標です。', async (s) => { await s.ring(t('運用中', { exact: true, nth: 0 })); await pause(2200)(s); await s.ring(t('下書き', { exact: true, nth: 0 })) }],
        ['数字は、基準、現在、目標の順に並びます。', ring(t('基準 35', { nth: 0 }))],
        ['ずれは小さいほどよいので、35から始めて、20を目指しています。', async (s) => { await s.trace([t('基準 35', { nth: 0 })], { ms: 900 }) }],
        ['横の棒は、目標までの進み具合です。いまは、半分近くまで来ました。', ring(l('達成率', { nth: 0 }))],
        ['色の付いた5つの印は、指標の作りのよさを、点数で表します。', async (s) => { await s.trace([t('S5', { exact: true, nth: 0 }), t('T4', { exact: true, nth: 0 })], { ms: 900, stay: 500 }) }],
      ],
    },
    {
      title: '指標を追加する',
      video: [
        ['次に、新しい指標を追加します。', start],
        ['「対象システム」で、AIを使っているシステムを選びます。', async (s) => { await s.ring(system); await pause(700)(s); await s.choose(system, '未来ERP'); await s.ring(null) }],
        ['すると、よく使う指標が並びます。計算式も、もう入っています。', async (s) => { await s.look(t('再現率', { tag: 'main button' }), 1.6, { at: [0, 0.5] }); await s.trace([t('認識精度', { tag: 'main button' }), t('再現率', { tag: 'main button' })], { ms: 600 }) }],
        ['「AI提案採用率」は、AIの案が、実際に使われた割合です。', ring(t('AI提案採用率', { tag: 'main button' }))],
        ['押すと、下の一覧に、下書きとして入ります。', async (s) => { await s.click(t('AI提案採用率', { tag: 'main button' })); await s.look(null); await s.ring(mine) }],
        ['行を押して、「基準値」と「目標値」を入れます。', async (s) => { await s.click(mine); await s.look(number(1), 1.6) }],
        ['いま3割なら、「基準値」は30です。目標は70にします。', async (s) => { await s.fill(number(0), '30', 150); await s.fill(number(2), '70', 150) }],
        ['「責任者ロール」も決めておくと、測り忘れを防ぎやすくなります。', async (s) => { await s.choose(c('[role="dialog"] select', { nth: 4 }), '購買部') }],
        ['数字をどこから取るかも書いて、「保存」を押します。', async (s) => { await s.fill(l('例: 受発注システムの欠品ログ'), '承認画面の記録を月末に集計', 70); await s.look(null); await s.click(dialogButton('保存'), { ms: 450 }) }],
      ],
    },
    {
      title: '採用して、値を更新する',
      video: [
        ['内容が決まったら、下書きの指標を使い始めます。', start],
        ['「採用」を押すと、「運用中」に変わります。', async (s) => { await s.click(t('採用', { exact: true, tag: 'main button', nth: -1 }), { ms: 900 }); await s.settle(200); await s.ring(t('運用中', { exact: true, nth: -1 })) }],
        ['測った値は、自動では入りません。担当の人が書き込みます。', async (s) => { await s.point(mine, { ms: 800 }) }],
        ['月に1回など、決めた間隔で行を押し、「現在値」を書き換えます。', async (s) => { await s.click(mine); await s.look(number(1), 1.6); await s.fill(number(1), '45', 150) }],
        ['保存すると棒が伸びて、目標までの近さが分かります。', async (s) => { await s.look(null); await s.click(dialogButton('保存'), { ms: 450 }); await s.settle(200); await s.look(mine, 1.8, { at: [0, 1.5] }); await s.ring(l('達成率', { nth: -1 })) }],
        ['使わなくなった指標は、右の箱の印でしまえます。後で戻せます。', async (s) => { await s.look(null); await s.point(l('アーカイブする', { nth: -1 }), { ms: 800 }); await s.ring(l('アーカイブする', { nth: -1 })) }],
      ],
    },
    {
      title: 'AIの案と、使い方のコツ',
      video: [
        ['何を測るか迷うときは、AIに案を出してもらえます。', start],
        ['「AIで生成」を押し、対象システムと、知りたいことを入れます。', async (s) => { await s.click(ai, { ms: 700 }); await s.choose(c('[role="dialog"] select', { nth: 0 }), '未来ERP'); await s.fill(l('例：OCRの読み取り精度'), '発注案の数量が合っているかを測りたい', 40) }],
        ['「AIでKPIを作成」を押すと、下書きが一覧に入ります。', async (s) => { await s.look(dialog, 1.4); await s.point(create, { ms: 700 }); await s.ring(create) }],
        ['本当に測れる数字かどうかを確かめてから、採用してください。', async (s) => { await s.press('Escape'); await s.look(null); await s.ring(t('採用', { exact: true, tag: 'main button', nth: 0 })) }],
        ['指標が多いと、測るだけで疲れます。まずは2つか3つで十分です。', async (s) => { await s.trace([forecast, t('発注案 無修正承認率'), mine], { ms: 700, stay: 450 }) }],
        ['AI精度指標の説明は、以上です。1つ選んで、目標を決めてみてください。', async (s) => { await s.point(system, { ms: 900 }); await s.ring(system) }],
      ],
    },
  ],
}
