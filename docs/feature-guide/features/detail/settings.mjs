import { c, dialogButton, go, pause, points, ring, t } from '../dsl.mjs'

const uses = points('設定を使う場面', ['プロジェクトの名前や説明を直す', '全体を、1つのファイルに保存する', '終わったプロジェクトを片づける'])

const name = c('main input:not([type="file"])', { nth: 0 })
const slug = c('main input:not([type="file"])', { nth: 1 })
const about = c('main textarea', { nth: 0 })
const save = t('保存', { exact: true, tag: 'main button' })
const out = t('エクスポート', { tag: 'main button' })
const load = t('インポート', { tag: 'main button' })
const remove = t('削除', { exact: true, tag: 'main button' })

/** 「インポート」でファイルを選んだ後の、取り込み方をたずねる画面を出す（取り込みはしない）。 */
const pickFile = (s) => s.frame.evaluate(() => {
  const input = document.querySelector('main input[type="file"]')
  const data = new DataTransfer()
  data.items.add(new File(['{}'], 'project-発注業務DX.json', { type: 'application/json' }))
  input.files = data.files
  input.dispatchEvent(new Event('change', { bubbles: true }))
})

export default {
  purpose: 'プロジェクトの名前や説明を直し、中身をまとめて保存します。読み込むときと、消すときの注意まで説明します。',
  chapters: [
    {
      title: '設定でできること',
      video: [
        ['設定の使い方を、くわしく説明します。', go('/settings')],
        ['この画面では、プロジェクト全体に関わることを決めます。', async (s) => { await s.trace([name, about, out], { ms: 700, stay: 350 }) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、プロジェクトの名前や説明を、直すときです。', uses(1)],
        ['2つめは、プロジェクト全体を、1つのファイルに保存するときです。', uses(2)],
        ['3つめは、終わったプロジェクトを、片づけるときです。', uses(3)],
      ],
    },
    {
      title: '名前と説明を直す',
      video: [
        ['では、名前と説明を直してみましょう。', async (s, ctx) => { await s.open(ctx.base) }],
        ['左のメニューから「設定」を開きます。', async (s) => { await s.menu('設定') }],
        ['「プロジェクト名」は、一覧や左上に出る名前です。', async (s) => { await s.point(name, { dx: 0.2, ms: 800 }); await s.ring(name) }],
        ['「スラッグ」は、プロジェクトを見分けるための、短い英字の名前です。', async (s) => { await s.point(slug, { dx: 0.2, ms: 800 }); await s.ring(slug) }],
        ['会社の中で、同じものは使えません。ふだんは、そのままでかまいません。', async (s) => { await s.ring(t('会社の中で重複できません')) }],
        ['「説明」には、目的と期限を書いておくと、初めての人に伝わります。', async (s) => { await s.append(about, '2027年3月の稼働を目指す。', 110) }],
        ['「保存」を押すと、変更が残ります。', async (s) => { await s.point(save, { ms: 700 }); await s.ring(save); await pause(600)(s); await s.click(save); await s.ring(null); await s.settle(200) }],
        ['この画面は、自動では保存されません。押し忘れに気をつけてください。', async (s) => { await s.ring(save) }],
      ],
    },
    {
      title: '全体をファイルに保存する',
      video: [
        ['次は、プロジェクト全体の控えを取る方法です。', go('/settings')],
        ['右上の「エクスポート」を押すと、中身を1つのファイルに保存できます。', async (s) => { await s.point(out, { ms: 800 }); await s.ring(out) }],
        ['大きく直す前に取っておくと、前の内容を残せます。', async (s) => { await s.trace([out], { ms: 900 }) }],
        ['読み込むときは、「インポート」でファイルを選びます。', async (s) => { await s.point(load, { ms: 700 }); await s.ring(load); await pause(900)(s); await pickFile(s); await s.settle(200) }],
        ['「追加」は、いまの内容を残したまま、足します。', async (s) => { await s.look(c('[role="dialog"]'), 1.5); await s.ring(dialogButton('追加で取り込む')) }],
        ['「置換」は、ファイルに無い内容を消します。気をつけて選んでください。', async (s) => { await s.point(dialogButton('置換で取り込む'), { ms: 700 }); await s.ring(dialogButton('置換で取り込む')) }],
        ['添付した資料や、外のサービスとの連携は、ファイルに入りません。', async (s) => { await s.ring(t('添付ファイルの本体')) }],
        ['ファイルには、プロジェクトの中身が入っています。渡す相手に気をつけましょう。', async (s) => { await s.click(dialogButton('キャンセル'), { ms: 500 }); await s.look(null); await s.ring(out) }],
      ],
    },
    {
      title: 'ロールを確かめる',
      video: [
        ['続いて、「ロール」のタブを見てみましょう。', go('/settings')],
        ['ロールとは、業務を受け持つ人や部署、システムのことです。', async (s) => { await s.click(t('ロール', { exact: true, tag: '[role="tab"]' }), { ms: 800 }) }],
        ['ここでは、登録したロールを確かめられます。', async (s) => { await s.trace([c('main [role="tabpanel"] p.font-medium', { nth: 0 }), c('main [role="tabpanel"] p.font-medium', { nth: 2 })], { ms: 800, stay: 500 }) }],
        ['直すときは、右の「編集」から、ロールの画面へ進みます。', async (s) => { await s.point(t('編集', { exact: true, tag: 'main button', nth: 0 }), { ms: 800 }); await s.ring(t('編集', { exact: true, tag: 'main button', nth: 0 })) }],
      ],
    },
    {
      title: '消すときの注意',
      video: [
        ['最後に、プロジェクトを消すときの注意です。', go('/settings')],
        ['下の「危険ゾーン」から、プロジェクトを消せます。', async (s) => { await s.scroll(about, 900, 700); await s.point(remove, { ms: 700 }); await s.ring(remove) }],
        ['消せるのは、会社の管理者だけです。', async (s) => { await s.ring(t('完全に削除されます')) }],
        ['押すと、確かめの画面が出ます。プロジェクトの名前を入れると進めます。', async (s) => { await s.ring(null); await s.click(remove, { ms: 700 }); await pause(1500)(s); await s.ring(c('#delete-project-name')) }],
        ['業務の流れも要求も、すべて消えます。元には戻せません。', async (s) => { await s.trace([t('プロジェクトを削除しますか')], { ms: 900 }) }],
        ['迷ったら「キャンセル」です。先に控えを取り、関係者に確かめましょう。', async (s) => { const cancel = t('キャンセル', { exact: true, tag: 'main button' }); await s.point(cancel, { ms: 800 }); await s.ring(cancel); await pause(1300)(s); await s.click(cancel); await s.ring(null) }],
        ['設定の説明は、以上です。まずは「説明」の欄を、見直してみてください。', async (s) => { await s.point(about, { dx: 0.3, ms: 900 }); await s.ring(about) }],
      ],
    },
  ],
}
