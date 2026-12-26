import { button, c, go, l, pause, points, ring, t } from '../dsl.mjs'

const uses = points('処理状況を使う場面', ['頼んだ処理が、終わったかを確かめる', '失敗した理由を調べる', '止まった取り込みを、やり直す'])

const badge = (text) => t(text, { exact: true, tag: 'main tbody span', nth: 0 })
const head = (text) => t(text, { exact: true, tag: 'main th button, main th' })
const reason = t('パスワードがかかっている', { nth: 0 })
const resume = t('再開', { exact: true, tag: 'main button', nth: 0 })

export default {
  purpose: '資料の取り込みやAIの生成が、どこまで進んだかを見る画面です。読み方から、失敗したときの直し方まで説明します。',
  chapters: [
    {
      title: '処理状況でできること',
      video: [
        ['処理状況の使い方を、くわしく説明します。', go('/jobs')],
        ['資料の取り込みやAIの生成には、時間がかかることがあります。', async (s) => { await s.trace([t('資料取り込み', { exact: true, nth: 0 }), t('KPI 生成', { exact: true })], { ms: 900, stay: 600 }) }],
        ['そこで、このような処理は、システムの裏側で動きます。', ring(t('バックグラウンド処理', { exact: true }))],
        ['どこまで進んだかを、まとめて見られるのが、この画面です。', async (s) => { await s.trace([badge('実行中'), t('60%', { exact: true })], { ms: 900, stay: 600 }) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、頼んだ処理が、終わったかを確かめるときです。', uses(1)],
        ['2つめは、うまくいかなかった理由を、調べるときです。', uses(2)],
        ['3つめは、途中で止まった取り込みを、やり直すときです。', uses(3)],
      ],
    },
    {
      title: '一覧の読み方',
      video: [
        ['では、一覧の読み方から見ていきましょう。', async (s, ctx) => { await s.open(ctx.base) }],
        ['左のメニューから「処理状況」を開きます。', async (s) => { await s.menu('処理状況') }],
        ['「状態」には、待機中、実行中、成功、失敗のどれかが出ます。', async (s) => { await s.look(badge('実行中'), 1.8, { at: [0.5, 3] }); await s.trace([badge('実行中'), badge('成功')], { ms: 800, stay: 500 }) }],
        ['「種別」は、何の処理かです。資料の取り込みや、AIの生成があります。', async (s) => { await s.trace([t('資料取り込み', { exact: true, nth: 0 }), t('KPI 生成', { exact: true })], { ms: 900, stay: 800 }) }],
        ['「進捗」は、どこまで進んだかの割合です。', async (s) => { await s.ring(t('60%', { exact: true })) }],
        ['「起票」は頼んだ時刻、「完了」は終わった時刻です。', async (s) => { await s.look(null); await s.ring(head('起票')); await pause(1300)(s); await s.ring(head('完了')) }],
        ['見出しを押すと、並べ替えられます。「状態」なら、失敗を探しやすくなります。', async (s) => { await s.click(head('状態'), { ms: 900 }); await pause(900)(s); await s.trace([badge('失敗')], { ms: 800 }) }],
      ],
    },
    {
      title: '終わるのを待つ',
      video: [
        ['次は、処理が終わるのを待つときの話です。', go('/jobs')],
        ['待っている間は、ほかの画面で仕事を進めてかまいません。', ring(badge('実行中'))],
        ['ただし、この画面の数字は、自動では変わりません。', async (s) => { await s.trace([t('60%', { exact: true })], { ms: 900 }) }],
        ['右上の「更新」を押すと、いまの状態に変わります。', async (s) => { await s.ring(button('更新')); await pause(1000)(s); await s.click(button('更新')); await s.ring(null) }],
        ['取り込みが「成功」になったら、「ナレッジ一覧」で中身を確かめます。', async (s) => { await s.trace([t('資料取り込み', { exact: true, nth: 1 })], { ms: 900 }); await s.ring(t('成功', { exact: true, tag: 'main tbody span', nth: 1 })) }],
      ],
    },
    {
      title: '失敗したとき',
      video: [
        ['続いて、「失敗」と出たときの進め方です。', go('/jobs')],
        ['まず、「結果」の欄で、赤い文字の理由を読みます。', async (s) => { await s.look(reason, 1.8); await s.ring(reason) }],
        ['この例では、ファイルにパスワードがかかっていました。', async (s) => { await s.trace([reason], { ms: 900 }) }],
        ['この場合は、パスワードを外したファイルを、あらためて取り込みます。', ring(reason)],
        ['下の「再開」は、同じファイルで、残りをやり直すボタンです。', async (s) => { await s.point(resume, { ms: 800 }); await s.ring(resume) }],
        ['通信の不調など、一時的な理由で止まったときに使います。', ring(resume)],
        ['ファイルに原因があるまま押しても、同じ所で止まります。', async (s) => { await s.trace([reason, resume], { ms: 900, stay: 500 }) }],
        ['「再開」が出るのは、資料の取り込みだけです。', async (s) => { await s.look(null); await s.ring(resume) }],
        ['AIの生成が失敗したときは、元の画面で、もう一度頼みます。', async (s) => { await s.trace([t('KPI 生成', { exact: true }), t('課題ノード提案', { exact: true })], { ms: 900, stay: 500 }) }],
      ],
    },
    {
      title: '使うときのコツ',
      video: [
        ['最後に、使うときのコツです。', go('/jobs')],
        ['結果が出ないときは、もう一度頼む前に、ここで状態を見ましょう。', async (s) => { await s.trace([badge('実行中')], { ms: 900 }); await s.ring(badge('実行中')) }],
        ['AIの処理を2回頼むと、費用も2回分かかることがあるからです。', async (s) => { await s.trace([t('資料取り込み', { exact: true, nth: 0 }), t('資料取り込み', { exact: true, nth: 1 })], { ms: 900, stay: 500 }) }],
        ['一覧に出るのは、新しい20件です。失敗は、早めに直しましょう。', ring(badge('失敗'))],
        ['処理状況の説明は、以上です。取り込みを頼んだ後に、開いてみてください。', async (s) => { await s.point(button('更新'), { ms: 900 }); await s.ring(button('更新')) }],
      ],
    },
  ],
}
