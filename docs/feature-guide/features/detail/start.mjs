import { button, c, dialog, dialogButton, l, pause, ring, t } from '../dsl.mjs'

const side = (text, more) => t(text, { exact: true, tag: 'aside a', ...more })
const head = (text) => t(text, { exact: true, tag: 'aside div, aside span, aside p, aside h3' })
const chip = (text) => t(text, { tag: 'main span' })

export default {
  purpose: 'プロジェクトを作って開き、左のメニューから順に使います。最初に見る画面と、迷ったときの調べ方を説明します。',
  chapters: [
    {
      title: '最初に開く画面',
      video: [
        ['Brain Proの使い方を、はじめから、くわしく説明します。', async (s) => { await s.open('/dashboard') }],
        ['ログインすると、この「ダッシュボード」が開きます。', ring(t('ダッシュボード', { exact: true, tag: 'main h1' }))],
        ['Brain Proでは、仕事を「プロジェクト」という単位に分けて残します。', async (s) => { await s.look(t('最近のプロジェクト', { tag: 'main h2' }), 1.5, { at: [0.8, 3] }); await s.ring(t('最近のプロジェクト', { tag: 'main h2' })) }],
        ['業務の図も、課題も、タスクも、1つのプロジェクトの中にまとまります。', async (s) => { await s.trace([t('発注業務DX', { tag: 'main p', nth: -1 }), t('グリーンファクトリー食品', { tag: 'main p' })], { ms: 900, stay: 900 }) }],
        ['参加しているものがあれば、ここを押すと、すぐに開けます。', ring(t('発注業務DX', { tag: 'main p', nth: -1 }))],
        ['左上の欄は、会社の切り替えです。複数の会社で使うときに選び直します。', async (s) => { await s.look(null); await s.click(t('IPLoT デモ', { tag: 'aside button' }), { ms: 700 }); await pause(1500)(s); await s.press('Escape') }],
      ],
    },
    {
      title: 'プロジェクトを作る',
      video: [
        ['新しく始めるときは、プロジェクトを作ります。', async (s) => { await s.open('/dashboard') }],
        ['右上の「新規プロジェクト」を押すと、一覧の画面に移ります。', async (s) => { await s.ring(t('新規プロジェクト', { tag: 'main button' })); await pause(900)(s); await s.click(t('新規プロジェクト', { tag: 'main button' })); await s.settle(300) }],
        ['もう一度「新規プロジェクト」を押すと、入力する枠が開きます。', async (s) => { await s.click(t('新規プロジェクト', { tag: 'main button' }), { ms: 900 }); await s.settle(200); await s.look(dialog, 1.4) }],
        ['名前には、何を良くする仕事なのかを書きます。ここでは「倉庫業務の改善」です。', async (s) => { await s.fill(l('ECサイト'), '倉庫業務の改善', 200) }],
        ['「スラッグ」は、見分けるための短い名前です。半角の英数字で書きます。', async (s) => { await s.fill(c('[role="dialog"] input', { nth: 1 }), 'warehouse', 160) }],
        ['説明に目的を1行書いておくと、一覧で見分けやすくなります。', async (s) => { await s.fill(l('プロジェクトの説明'), '入荷と棚卸しの手作業を減らす', 160) }],
        ['「作成」を押すと、一覧にカードが増えます。', async (s) => { await s.click(dialogButton('作成')); await s.look(null); await s.settle(300); await s.ring(t('倉庫業務の改善', { tag: 'main h3' })) }],
      ],
    },
    {
      title: 'プロジェクトの画面を読む',
      video: [
        ['カードを押すと、そのプロジェクトの画面が開きます。', async (s) => { await s.click(t('倉庫業務の改善', { tag: 'main h3' })); await s.settle(700) }],
        ['「設定の充実度」は、どこまで書き込んだかの目安です。', async (s) => { await s.look(t('設定の充実度', { tag: 'main h2' }), 1.5, { at: [0, 3] }); await s.ring(t('設定の充実度', { tag: 'main h2' })) }],
        ['作ったばかりなので、どの項目も灰色です。灰色は、まだ何も無い印です。', async (s) => { await s.trace([chip('背景・目的・成功基準'), chip('ロール'), chip('ASIS業務フロー')], { ms: 550, stay: 450 }) }],
        ['書き込みの進んだ「発注業務DX」では、このように緑に変わります。', async (s, ctx) => { await s.look(null); await s.open(ctx.base) }],
        ['数字は、登録した件数です。中身が良いかどうかまでは、分かりません。', async (s) => { await s.look(t('設定の充実度', { tag: 'main h2' }), 1.5, { at: [0, 3] }); await s.ring(chip('ロール')) }],
      ],
    },
    {
      title: '左のメニューから使う',
      video: [
        ['作業は、左のメニューから始めます。', null],
        ['上から下へ、進める順番に近い並びになっています。', async (s) => { await s.look(side('チャット履歴'), 1.6, { at: [0, 0.5] }); await s.trace([side('背景・目的'), side('ナレッジ取り込み')], { ms: 600, stay: 300 }) }],
        ['最初は「背景・目的」です。なぜ始めるのかを書きます。', ring(side('背景・目的'))],
        ['次に「共通マスタ」で、担当やシステムの名前を登録します。', async (s) => { await s.scroll('aside nav', 540, 1100); await s.ring(head('共通マスタ')) }],
        ['「現状把握」で今の業務を図にして、「課題・打ち手」で直す所を決めます。', async (s) => { await s.scroll('aside nav', 490, 700); await s.ring(head('現状把握')); await pause(700)(s); await s.scroll('aside nav', 520, 700); await s.ring(head('課題・打ち手')) }],
        ['全部を埋める必要はありません。必要な画面から使ってください。', async (s) => { await s.ring(null); await s.scroll('aside nav', -2200, 1500) }],
        ['よく使う画面は、名前の横の星を押すと、いちばん上に並びます。', async (s) => { await s.point(side('背景・目的'), { ms: 700 }); await pause(300)(s); await s.click(l('お気に入りに追加', { within: 'aside' }), { ms: 500, after: 100 }); await s.look(null); await s.ring(head('お気に入り')) }],
      ],
    },
    {
      title: '迷ったときの調べ方',
      video: [
        ['使い方に迷ったときの、調べ方を紹介します。', async (s, ctx) => { await s.open(`${ctx.base}/background`) }],
        ['画面の右上の「操作方法」を押すと、その画面の手順が短く出ます。', async (s) => { await s.click(button('操作方法'), { ms: 900 }); await s.settle(200); await s.look(dialog, 1.4) }],
        ['「マニュアルを見る」のある画面では、図と動画でも確かめられます。', async (s) => { await s.press('Escape'); await s.look(null); await s.click(button('マニュアルを見る'), { ms: 700 }); await pause(500)(s); await s.scroll(dialog, 480, 700) }],
        ['入力は、欄の外を押すと保存される画面と、「保存」を押す画面があります。', async (s) => { await s.press('Escape'); await s.settle(100); await s.ring(c('main textarea', { nth: 0 })) }],
        ['移る前に「保存」のボタンが無いか、右上を見る習慣をつけると安心です。', async (s, ctx) => { await s.open(`${ctx.base}/roadmap`); await s.ring(button('保存')) }],
        ['全体の順番を知りたいときは、左の「ガイド」を開きます。', async (s) => { await s.menu('ガイド') }],
        ['Brain Proの説明は、以上です。まず、身近な業務で1つ作ってみてください。', async (s) => { await s.ring(t('全体の流れ', { tag: 'main h2' })) }],
      ],
    },
  ],
}
