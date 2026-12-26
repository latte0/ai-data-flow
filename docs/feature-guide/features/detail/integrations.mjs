import { button, c, go, l, pause, points, t } from '../dsl.mjs'

const partners = points('つなげる相手', ['GitHubから、機能やデータの表を作る', 'BacklogやJiraから、課題を取り込む'])
const ready = points('先に用意すること', ['GitHubから読むための鍵', 'BacklogやJiraから読むための鍵', 'AIの設定'])

const heading = (text) => t(text, { tag: 'main h2' })
const field = (placeholder) => c(`main input[placeholder="${placeholder}"]`)
const small = (text) => t(text, { exact: true, tag: 'main button', nth: 0 })
const label = (text) => t(text, { tag: 'main label', nth: 0 })
/** 「課題トラッカー連携」の枠を、画面の上のほうへ送る。 */
const toTracker = async (s) => { await s.open(s.integrations); await s.scroll(t('コードからマトリクスを自動生成'), 620, 300) }
const at = (path) => async (s, ctx) => { s.integrations = `${ctx.base}/integrations`; await path(s, ctx) }

/** 案件のトップを開く。左のメニューは、会議や業務フローの名前が後から出て下へずれるので、出そろうまで待つ。 */
const home = async (s, ctx) => {
  await s.open(ctx.base)
  for (const text of ['発注DX週次定例', '調達']) await s.has(t(text, { tag: 'aside span, aside a, aside button, nav span, nav a, nav button' }), 3000)
}

export default {
  purpose: '外のサービスにある情報を取り込みます。GitHubのプログラムから表を作り、BacklogやJiraの課題をタスクにします。',
  // つないだ後の画面を説明するための、登録だけした連携（保存するだけで、相手には接続しない。自動同期は切っておく）
  prepare: async (ctx) => {
    await ctx.post(`/projects/${ctx.id}/github-connections`, { repoFullName: 'example-foods/order-system', branch: 'main', token: 'sample', autoSync: false, syncIntervalMinutes: 60 })
    await ctx.post(`/projects/${ctx.id}/tracker-connections`, { provider: 'BACKLOG', host: 'example.backlog.com', credential: 'sample', projectKey: 'ORDER', autoSync: false, syncIntervalMinutes: 60 })
  },
  chapters: [
    {
      title: 'コード連携でできること',
      video: [
        ['コード連携の使い方を、くわしく説明します。', home],
        ['左のメニューから「コード連携」を開きます。', async (s) => { await s.menu('コード連携') }],
        ['外のサービスにある情報を、Brain Proへ取り込むための画面です。', async (s) => { await s.ring(t('コード連携（GitHub）', { tag: 'main h1' })) }],
        ['つなげる相手は、大きく2つあります。', partners(0)],
        ['1つめは、GitHubです。システムのプログラムを置く、保管場所のことです。', partners(1)],
        ['中身をAIが読んで、機能やデータの一覧を、表に書き出します。', pause(3000)],
        ['2つめは、BacklogやJiraです。課題や作業を管理するサービスです。', partners(2)],
        ['そこにある課題を、Brain Proの「タスク」として取り込めます。', pause(3000)],
        ['同じことを、2か所に書き写す手間を減らすのが、ねらいです。', async (s) => { await s.hideBoard(); await s.trace([t('コードからマトリクスを自動生成')], { ms: 900 }) }],
      ],
    },
    {
      title: '始める前の準備',
      video: [
        ['つなぐ前に、用意することがあります。', go('/integrations')],
        ['まず、GitHubから読むための鍵です。「アクセストークン」と呼ばれます。', async (s) => { await ready(0)(s); await ready(1)(s) }],
        ['GitHubの画面で作るので、開発の担当者に頼むと、早く進みます。', pause(3000)],
        ['BacklogやJiraを使うときも、同じように、専用の鍵を作っておきます。', ready(2)],
        ['プログラムを読むのはAIなので、AIの設定も済ませておきましょう。', ready(3)],
        ['鍵は、パスワードと同じです。メールやチャットに貼らないでください。', pause(3500)],
      ],
    },
    {
      title: 'GitHubをつなぐ',
      video: [
        ['では、GitHubをつなぐ手順です。', go('/integrations')],
        ['右上の「リポジトリ連携」を押します。', async (s) => { await s.click(button('リポジトリ連携'), { ms: 900 }) }],
        ['「リポジトリ」は、プログラムの入れ物のことです。', async (s) => { await s.look(field('owner/repo'), 1.6, { at: [0.8, 2] }); await s.ring(label('リポジトリ')) }],
        ['持ち主の名前と、入れ物の名前を、斜めの線で区切って書きます。', async (s) => { await s.fill(field('owner/repo'), 'example-foods/order-system', 80) }],
        ['「ブランチ」は、どの版を読むかです。迷ったら、このままにします。', async (s) => { await s.look(field('main'), 1.6, { at: [0.5, 2] }); await s.ring(field('main')) }],
        ['次の欄に、用意した鍵を貼り付けます。文字は隠れて表示されます。', async (s) => { await s.look(null); await s.fill(c('main input[type="password"]', { nth: 0 }), 'sample-key-0001', 90) }],
        ['「自動同期」を入れると、決めた間隔で、変更がないかを調べます。', async (s) => { await s.look(label('自動同期を有効にする'), 1.6, { at: [1.5, 0] }); await s.ring(label('自動同期を有効にする')) }],
        ['最後に「連携する」を押します。この動画では、押さずに進みます。', async (s) => { await s.look(null); await s.ring(button('連携する')); await pause(2800)(s); await s.ring(null); await s.click(small('キャンセル'), { ms: 700 }) }],
      ],
    },
    {
      title: 'プログラムを読み込む',
      video: [
        ['次は、つないだ後の進み具合を見ましょう。', go('/integrations')],
        ['つないだ入れ物は、このように1枚のカードで表示されます。', async (s) => { await s.ring(t('example-foods/order-system', { exact: true, nth: 0 })) }],
        ['「今すぐ同期」を押すと、AIがプログラムを読み始めます。', async (s) => { await s.look(small('今すぐ同期'), 1.7, { at: [0.2, 1.5] }); await s.ring(small('今すぐ同期')) }],
        ['取り出すのは、機能、データの表、状態の種類、利用者の役割です。', async (s) => { await s.look(null); await s.ring(t('API・テーブル・ステータス・ロール', { exact: true, nth: 0 })) }],
        ['結果は、左のメニューの「CRUD表」などに書き込まれます。', async (s) => { await s.ring(t('CRUD表', { exact: true, tag: 'aside a, aside button, nav a, nav button' })) }],
        ['一度読めば、その後は、変更があったときに読み直すだけで済みます。', async (s) => { await s.ring(small('今すぐ同期')) }],
        ['AIの読み違いもあります。開発の担当者と、一緒に確かめてください。', pause(3000)],
        ['「実行履歴」では、いつ読んだか、失敗した理由は何かを確かめられます。', async (s) => { await s.ring(null); await s.click(small('実行履歴'), { ms: 700 }); await s.settle(200); await s.ring(t('実行履歴はまだありません', { nth: 0 })) }],
      ],
    },
    {
      title: 'BacklogやJiraをつなぐ',
      video: [
        ['続いて、BacklogやJiraをつなぐ手順です。', at(toTracker)],
        ['この設定ができるのは、プロジェクトの管理者だけです。', async (s) => { await s.ring(t('管理者限定', { exact: true, nth: 0 })) }],
        ['「トラッカー連携を追加」を押します。トラッカーは、課題の管理道具です。', async (s) => { await s.ring(null); await s.click(small('トラッカー連携を追加'), { ms: 900 }) }],
        ['はじめに、どちらのサービスを使うかを選びます。', async (s) => { await s.click(small('Jira'), { ms: 600 }); await pause(700)(s); await s.click(small('Backlog'), { ms: 400 }) }],
        ['Backlogなら、いつも開く画面のURLから、最初の部分を書きます。', async (s) => { await s.look(field('example.backlog.com'), 1.6, { at: [0.8, 0.5] }); await s.fill(field('example.backlog.com'), 'example.backlog.com', 100) }],
        ['「プロジェクトキー」は、課題の番号の頭に付く、英字の記号です。', async (s) => { await s.look(field('例: IPLOT'), 1.6); await s.fill(field('例: IPLOT'), 'ORDER', 200) }],
        ['書いておくと、取り込む課題を、1つのプロジェクトに絞れます。', async (s) => { await s.ring(field('例: IPLOT')) }],
        ['鍵は、保存した後は、画面で見られません。元の鍵も控えておきます。', async (s) => { await s.look(null); await s.ring(c('main input[type="password"]', { nth: 0 })) }],
        ['「追加」で登録です。ここでも、押さずに進みます。', async (s) => { await s.ring(small('追加')); await pause(1800)(s); await s.ring(null); await s.click(small('キャンセル'), { ms: 600 }) }],
      ],
    },
    {
      title: '課題を取り込む',
      video: [
        ['ここからは、課題を取り込む手順です。', at(toTracker)],
        ['まず「接続テスト」で、相手につながるかを確かめます。', async (s) => { await s.look(small('接続テスト'), 1.6, { at: [0, 1.5] }); await s.ring(small('接続テスト')) }],
        ['はじめての取り込みは、「フル移行」です。課題を全部取り込みます。', async (s) => { await s.look(small('フル移行'), 1.6, { at: [2, 0] }); await s.ring(small('フル移行')) }],
        ['もう一度押しても、同じ課題が2つに増えることはありません。', pause(3000)],
        ['2回目からは「差分同期」です。前回から変わった課題だけを取り込みます。', async (s) => { await s.ring(small('差分同期')) }],
        ['取り込みは、相手からBrain Proへの、一方通行です。', async (s) => { await s.look(null); await s.trace([t('example.backlog.com', { exact: true, nth: 0 })], { ms: 900 }) }],
        ['Brain Proで直した内容は、次の取り込みで、上書きされることがあります。', pause(3500)],
        ['そのため、課題の直しは、元のサービスで続けるのが安心です。', async (s) => { await s.ring(t('example.backlog.com', { exact: true, nth: 0 })) }],
      ],
    },
    {
      title: '進み具合と、失敗の見方',
      video: [
        ['最後に、進み具合と、失敗したときの見方です。', async (s, ctx) => { await s.open(`${ctx.base}/integrations`); await s.scroll(t('コードからマトリクスを自動生成'), 3000, 300) }],
        ['いちばん下の「バッチ管理」に、裏で進む処理が並びます。', async (s) => { await s.ring(heading('バッチ管理')) }],
        ['赤い印が、失敗した処理です。行を開くと、失敗した理由を読めます。', async (s) => { await s.look(c('main tbody tr', { nth: -1 }), 1.5, { at: [0.2, 0] }); await s.ring(t('失敗', { exact: true, tag: 'main tbody span', nth: -1 })) }],
        ['理由を直してから、「再実行」を押します。', async (s) => { await s.look(null); await s.ring(t('再実行', { exact: true, tag: 'main button', nth: -1 })) }],
        ['鍵の期限が切れて、読めなくなることもあります。', async (s, ctx) => { await s.ring(null); await s.scroll(heading('バッチ管理'), -700, 900); await s.trace([t('example.backlog.com', { exact: true, nth: 0 })], { ms: 500 }) }],
        ['BacklogやJiraは、鉛筆の印から、新しい鍵に替えられます。', async (s) => { await s.ring(l('編集', { nth: -1 })) }],
        ['GitHubは、一度ごみ箱の印で連携を外してから、もう一度つなぎます。', async (s) => { await s.ring(l('連携を削除')) }],
        ['コード連携の説明は、以上です。まずは、鍵を作れる人を確かめてください。', async (s) => { await s.ring(null); await s.scroll(t('example-foods/order-system', { exact: true, nth: 0 }), -3000, 900); await s.ring(button('リポジトリ連携')) }],
      ],
    },
  ],
}
