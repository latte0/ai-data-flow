import { c, l, ring, t } from './dsl.mjs'

const group = '現状システム把握'

export default [
  {
    id: 'integrations', group, name: 'コード連携', path: '/integrations',
    purpose: 'ソースコードや、Backlog・Jiraの課題を、このアプリに取り込みます。',
    steps: [
      ['リポジトリをつなぐ', 'GitHubのコードを読み、APIやテーブルを各表に入れます。', t('リポジトリ連携', { tag: 'main button' })],
      ['課題管理ツールをつなぐ', 'BacklogやJiraの課題を、タスクとして取り込みます。', t('トラッカー連携を追加')],
      ['進み具合を見る', '取り込みの状態と、失敗したときの理由が分かります。', t('連携中のリポジトリがありません')],
    ],
    video: [
      ['「リポジトリ連携」で、GitHubのコードをつなぎます。', async (s) => { await s.click(t('リポジトリ連携', { tag: 'main button', nth: 0 })); await s.settle(500) }],
      ['「トラッカー連携を追加」で、BacklogやJiraをつなぎます。', async (s) => { await s.press('Escape'); await s.settle(300); await s.click(t('トラッカー連携を追加')); await s.settle(500) }],
      ['キーは管理者が発行して、ここに入れます。', null],
    ],
  },
  {
    id: 'page-screenshots', group, name: 'ページ別スクリーンショット', path: '/page-screenshots',
    purpose: 'システムの画面をページごとに集め、業務フローから参照できるようにします。',
    steps: [
      ['画面を追加する', '画像を入れるか、GitHubやFigmaとつなぎます。', t('追加', { exact: true, tag: 'main button' })],
      ['ページのURLで分ける', '同じページの画像は、1つにまとまります。', t('/orders/approve')],
      ['業務フローから見る', '作業に紐づけると、図の上で画面を確かめられます。', t('在庫一覧')],
    ],
    video: [
      ['画面の画像が、ページのURLごとに並びます。', ring(t('/orders/approve'))],
      ['「追加」を押して、ページのURLと画像を入れます。', async (s) => { await s.click(t('追加', { exact: true, tag: 'main button' })); await s.settle(400); await s.fill(l('/orders/list'), '/receiving') }],
      ['集めた画面は、業務フローの作業に紐づけられます。', async (s) => { await s.click(t('キャンセル', { tag: 'button' })) }],
    ],
  },
  {
    id: 'dfd', group, name: 'DFD', path: '/dfd',
    purpose: '業務を、データの流れで表す図です。どこから来て、どこに残るかを確かめます。',
    steps: [
      ['業務フローから作る', '「再生成」を押すと、業務フローが処理として並びます。', t('再生成', { tag: 'main button' })],
      ['相手と保管先を足す', '社外の相手は「外部実体」、保管先は「オブジェクト」です。', t('外部実体', { tag: 'main button' })],
      ['データの流れをつなぐ', '図形の端からドラッグして、流れる情報を選びます。', t('入荷を検収する', { tag: '.react-flow__node' })],
    ],
    video: [
      ['丸が処理、四角が社外の相手、線の間がデータの保管先です。', null],
      ['「外部実体」を押すと、やりとりする相手を追加できます。', async (s) => { await s.click(t('外部実体', { tag: 'main button' })); await s.settle(800) }],
      ['「一覧表」では、データの流れを表で確かめられます。', async (s) => { await s.click(t('一覧表', { exact: true, tag: 'main button' })); await s.settle(600) }],
    ],
  },
  {
    id: 'object-map', group, name: 'オブジェクト関係性マップ', path: '/object-map',
    purpose: '「仕入先」「発注」などの管理する対象と、その関係を図にします。',
    steps: [
      ['対象を追加する', '「オブジェクト追加」か、DFDからの取り込みで増やします。', t('オブジェクト追加', { tag: 'main button' })],
      ['関係を線で引く', 'カードの端からドラッグして、1対多などを選びます。', t('関係線を追加', { tag: 'main button' })],
      ['領域で囲む', '囲んだ中のカードは、その領域に入ります。', t('スコープ', { tag: 'main button' })],
    ],
    video: [
      ['カードが管理する対象、線がその関係です。', null],
      ['「オブジェクト追加」で、対象を増やします。', async (s) => { await s.click(t('オブジェクト追加', { tag: 'main button' })); await s.settle(700) }],
      ['左の一覧から選ぶと、説明やテーブルを確かめられます。', async (s) => { await s.click(t('発注明細', { exact: true, tag: 'main button', nth: 0 })); await s.settle(600) }],
    ],
  },
  {
    id: 'er-diagram', group, name: 'ER図', path: '/er-diagram',
    purpose: 'データベースのテーブルと、テーブルどうしのつながりを図で見ます。',
    steps: [
      ['表示を切り替える', '全カラム、キーのみ、テーブル名のみから選びます。', t('キーのみ', { tag: 'main button' })],
      ['並べ直す', '「自動整列」で、対象ごとにまとめて並びます。', t('自動整列', { tag: 'main button' })],
      ['テーブルを開く', '下の一覧から、データカタログの詳細に移れます。', t('テーブル一覧（オブジェクト別）')],
    ],
    video: [
      ['点線の囲みが管理する対象、中の箱がテーブルです。', null],
      ['「キーのみ」にすると、つながりが見やすくなります。', async (s) => { await s.click(t('キーのみ', { tag: 'main button' })); await s.settle(400) }],
      ['「自動整列」で、並びを整えます。', async (s) => { await s.click(t('自動整列', { tag: 'main button' })); await s.settle(900) }],
    ],
  },
  {
    id: 'catalog', group, name: 'データカタログ', path: '/catalog',
    purpose: 'テーブルと項目の意味をまとめます。DBやCSVからも取り込めます。',
    steps: [
      ['テーブルを取り込む', 'DBにつなぐか、スキーマやCSVを読み込みます。', t('スキーマから取り込み')],
      ['手で追加する', '「テーブル追加」で、1つずつ登録できます。', t('テーブル追加', { tag: 'main button' })],
      ['意味を書く', 'テーブルを開いて、項目の説明を書きます。', t('purchase_order_lines')],
    ],
    video: [
      ['「在庫」のテーブルを開きます。', async (s) => { await s.click(t('在庫を管理するテーブル')); await s.settle(900) }],
      ['項目ごとに、名前と型、誰が使えるかが並びます。', ring(t('カラム一覧'))],
      ['「編集」で、項目の意味や説明を書きます。', async (s) => { await s.click(t('編集', { exact: true, tag: 'main button', nth: 1 })); await s.settle(500) }],
    ],
  },
]
