import { c, l, ring, t } from './dsl.mjs'

const group = '背景・目的 / ナレッジ'

export default [
  {
    id: 'background', group, name: '背景・目的', path: '/background',
    purpose: 'なぜ始めるのか、何を達成するのか、どうなれば成功かを残します。',
    steps: [
      ['3つの欄に書く', '背景・目的・成功基準を書きます。欄の外を押すと保存されます。', c('main textarea', { nth: 0 })],
      ['成功基準は数字にする', '「発注ミスを月2件以下」のように、測れる形で書きます。', c('main textarea', { nth: 2 })],
      ['関連資料を入れる', '企画書や現状の資料を、下の枠に入れておけます。', t('ファイルをドラッグ')],
    ],
    video: [
      ['背景の欄に、始める理由を書き足します。', (s) => s.append(c('main textarea', { nth: 0 }), '来年4月に担当者が異動する。')],
      ['欄の外を押すと、自動で保存されます。', (s) => s.away()],
      ['成功基準は、件数や割合など、測れる形で書きます。', ring(c('main textarea', { nth: 2 }))],
      ['企画書や現状の資料は、下の枠に入れておけます。', ring(t('ファイルをドラッグ'))],
    ],
  },
  {
    id: 'chat-history', group, name: 'チャット履歴', path: '/knowledge/chat-history',
    purpose: 'SlackやLINEなどから届いた会話を、まとめて探して読み返せます。',
    steps: [
      ['言葉で探す', '発言の内容、ルーム名、発言者で探せます。', l('受信履歴を検索')],
      ['期間とサービスで絞る', '過去7日だけ、Slackだけ、のように絞れます。', t('過去7日')],
      ['前後の会話を読む', '発言を選ぶと、右側に前後のやりとりが出ます。', t('山本 玲奈', { nth: 0 })],
    ],
    video: [
      ['「在庫」という言葉で探します。', async (s) => { await s.fill(l('受信履歴を検索'), '在庫'); await s.click(t('検索', { exact: true, tag: 'button' })); await s.settle(300) }],
      ['発言を選ぶと、右側に前後の会話が出ます。', async (s) => { await s.click(l('佐藤 美咲')); await s.settle(300); await s.ring(t('会話の前後')) }],
      ['期間は、今日、過去7日、過去30日から選べます。', async (s) => { await s.click(t('過去7日', { tag: 'button' })); await s.settle(300) }],
    ],
  },
  {
    id: 'resource-history', group, name: 'リソース履歴', path: '/knowledge/resource-history',
    purpose: '外部から届いた文書や会議の録画の記録を、まとめて探せます。',
    steps: [
      ['言葉で探す', 'タイトルと本文の両方から探します。', l('受信履歴を検索')],
      ['種別で絞る', '文書、録画などの種別を選びます。', c('main select')],
      ['内容を読む', '一覧から選ぶと、右側に中身が出ます。', l('在庫データ項目定義書')],
    ],
    video: [
      ['種別を「録画」に絞ります。', async (s) => { await s.choose(c('main select'), '録画'); await s.settle(300) }],
      ['選ぶと、録画から起こした内容を右側で読めます。', async (s) => { await s.click(l('週次定例')); await s.settle(300); await s.ring(t('受信内容')) }],
      ['言葉でも探せます。', async (s) => { await s.choose(c('main select'), 'すべて'); await s.fill(l('受信履歴を検索'), 'EDI'); await s.click(t('検索', { exact: true, tag: 'button' })); await s.settle(300) }],
    ],
  },
  {
    id: 'knowledge-folders', group, name: 'フォルダ', path: '/knowledge/folders',
    purpose: '資料の保存場所を変えずに、用途ごとの棚へ分類します。',
    steps: [
      ['フォルダの型を入れる', '用意された構成を適用すると、棚がまとめてできます。', t('プロジェクト標準を適用')],
      ['資料を選ぶ', 'まとめたい資料にチェックを入れます。', c('main input[type=checkbox]', { nth: 0 })],
      ['分類する', '選んだ資料を棚に入れます。1つの資料を複数の棚に入れられます。', t('件を分類')],
    ],
    video: [
      ['用意された構成を適用すると、フォルダがまとめてできます。', async (s) => { await s.click(t('プロジェクト標準を適用')); await s.settle(500) }],
      ['分類したい資料にチェックを入れます。', async (s) => { await s.fill(l('フォルダ内を検索'), '在庫'); await s.settle(400); await s.click(l('在庫データ項目定義書.xlsxを選択')) }],
      ['右側で入れるフォルダを選び、「分類」を押します。', async (s) => { await s.click(t('業務要件', { tag: 'main label' })); await s.click(t('件を分類', { tag: 'button' })); await s.settle(400) }],
    ],
  },
  {
    id: 'knowledge-ingestion', group, name: 'ナレッジ取り込み', path: '/knowledge/ingestion',
    expected: ['drive/files'], // 手元では Google ドライブにつながない
    purpose: '資料をまとめて読み込み、AIが用語・人・システムの関係を取り出します。',
    steps: [
      ['新規バッチを作る', 'ファイルか、Google ドライブの資料を選びます。', t('新規バッチ')],
      ['進み具合を見る', '件数と、完了・失敗の数が出ます。', t('仕入先・連携の資料')],
      ['失敗だけやり直す', '中を開くと、失敗したファイルと理由が分かります。', t('一部失敗')],
    ],
    video: [
      ['「新規バッチ」で、取り込みを始めます。', async (s) => { await s.click(t('新規バッチ')); await s.settle(300) }],
      ['名前をつけて、資料を選び、「取り込みを開始」を押します。', async (s) => { await s.fill(l('業務資料'), '契約書の取り込み'); await s.ring(t('取り込みを開始')) }],
      ['取り込みの一覧では、完了と失敗の数が分かります。', async (s) => { await s.click(t('キャンセル', { tag: 'button' })); await s.settle(300); await s.ring(t('全 3 件', { nth: 0 })) }],
      ['開くと、どのファイルで失敗したかが分かります。', async (s) => { await s.click(t('仕入先・連携の資料')); await s.settle(500); await s.ring(t('取引基本契約書.pdf')) }],
      ['失敗したファイルだけを、やり直せます。', ring(t('全リトライ', { tag: 'button' }))],
    ],
  },
  {
    id: 'knowledge-graph', group, name: 'ナレッジグラフ', path: '/knowledge/graph',
    purpose: '資料から取り出した用語・人・システムの関係を、図で見渡せます。',
    steps: [
      ['種類で絞る', '人物、システム、組織などを選んで表示を切り替えます。', t('システム', { exact: true, tag: 'main button' })],
      ['言葉で探す', '用語の名前で探します。', l('ラベル検索')],
      ['くわしく見る', '四角を押すと、説明と、出てきた資料が分かります。', t('有効在庫', { tag: 'main div, main text' })],
    ],
    video: [
      ['四角が用語や人、線がその関係です。', (s) => s.click(l('全体表示'))],
      ['「有効在庫」を押すと、説明と、出てきた資料が分かります。', async (s) => { await s.click(t('有効在庫', { tag: 'main div, main text' })); await s.settle(400) }],
      ['上のボタンで、表示する種類を切り替えます。', async (s) => { await s.click(t('組織', { exact: true, tag: 'main button' })); await s.settle(300) }],
    ],
  },
  {
    id: 'knowledge-list', group, name: 'ナレッジ一覧', menu: 'ナレッジ一覧編集', path: '/knowledge/list',
    purpose: '取り出した用語や関係を表で見直し、名前の直しや統合をします。',
    steps: [
      ['3つの表を切り替える', 'ノード（用語など）、文書、関係の表があります。', t('文書（5）')],
      ['直す', '鉛筆のボタンで、名前や説明を直します。', l('編集', { nth: 0 })],
      ['まとめる', '同じ意味の用語が2つあるときは、1つに統合します。', c('main tbody tr:nth-child(3) td:last-child button', { nth: 0 })],
    ],
    video: [
      ['「在庫」で探します。', async (s) => { await s.fill(l('ラベル検索'), '在庫'); await s.settle(300) }],
      ['鉛筆のボタンで、名前や説明を直せます。', async (s) => { await s.click(l('編集', { nth: 0 })); await s.settle(300) }],
      ['「関係」の表では、用語どうしのつながりを確かめます。', async (s) => { await s.press('Escape'); await s.settle(200); await s.click(t('関係（12）')); await s.settle(300) }],
    ],
  },
  {
    id: 'rag-search', group, name: 'ナレッジ横断検索', menu: 'RAG索引', path: '/rag',
    purpose: 'このプロジェクトに入れた内容を、まとめて言葉で探します。',
    steps: [
      ['言葉で探す', '業務の名前、会話、資料の中身を、1か所で探せます。', l('プロジェクトナレッジを検索')],
      ['種類で絞る', '資料だけ、チャットだけ、のように切り替えます。', t('チャット', { exact: true, tag: 'main button' })],
      ['元の画面へ移る', '「元ページ」を押すと、その内容がある画面が開きます。', t('元ページ', { exact: true, nth: 0 })],
    ],
    video: [
      ['探したい言葉を入れます。', async (s) => { await s.fill(l('プロジェクトナレッジを検索'), '転記'); await s.settle(900) }],
      ['資料、会話、用語が、まとめて見つかります。', null],
      ['上のボタンで、チャットだけに絞ることもできます。', async (s) => { await s.click(t('チャット', { exact: true, tag: 'main button' })); await s.settle(700) }],
      ['「元ページ」を押すと、その内容がある画面が開きます。', async (s) => { await s.click(t('すべて', { exact: true, tag: 'main button' })); await s.settle(500); await s.ring(t('元ページ', { exact: true, nth: 0 })) }],
    ],
  },
  {
    id: 'knowledge-settings', group, name: 'ナレッジ設定', path: '/knowledge/settings',
    purpose: '資料の読み取りにAIを使うかどうかと、使うモデルを決めます。',
    steps: [
      ['AIを使うか決める', '切ると、文字だけを保存し、AIの料金はかかりません。', t('AI 抽出を有効にする')],
      ['モデルを選ぶ', '料金を見ながら選びます。選ぶとすぐに保存されます。', t('抽出に使うモデル')],
      ['1回の上限を決める', '一度に取り込めるファイルの数です。', t('最大ファイル数')],
    ],
    video: [
      ['AIによる読み取りは、ここで入れたり切ったりできます。', ring(t('AI 抽出を有効にする'))],
      ['使うモデルは、料金を見ながら選びます。', async (s) => { await s.click(c('main [role=combobox]', { nth: 0 })); await s.settle(300) }],
      ['取り込めるファイルの数は、変えたあとに保存を押します。', async (s) => { await s.press('Escape'); await s.settle(200); await s.fill(c('main input[type=number]'), '100'); await s.ring(t('設定を保存')) }],
    ],
  },
]
