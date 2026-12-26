import { c, l, t } from './dsl.mjs'

const group = '背景・目的 / ナレッジ'

export default [
  {
    id: 'background', group, name: '背景・目的', path: '/background',
    purpose: 'なぜ始めるのか、何を目指すのかと、会社の人・もの・金、関わる人をまとめます。',
    steps: [
      ['どこまで書いたかを見る', '上の見出しに、書いた欄の数が出ます。押すと、その場所へ進みます。', c('main nav a[href="#background"]')],
      ['まとめを書く', '全体の話を3行くらいで書きます。欄の外を押すと保存されます。', c('main textarea[aria-label="背景のまとめ"]')],
      ['分けて書く', 'きっかけや、いま困っていることを、数字を入れて書きます。', c('main textarea[aria-label="きっかけ・経緯"]')],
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
  },
  {
    id: 'resource-history', group, name: 'リソース履歴', path: '/knowledge/resource-history',
    purpose: '外部から届いた文書や会議の録画の記録を、まとめて探せます。',
    steps: [
      ['言葉で探す', 'タイトルと本文の両方から探します。', l('受信履歴を検索')],
      ['種別で絞る', '文書、録画などの種別を選びます。', c('main select')],
      ['内容を読む', '一覧から選ぶと、右側に中身が出ます。', l('在庫データ項目定義書')],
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
  },
  {
    id: 'knowledge-graph', group, name: 'ナレッジグラフ', path: '/knowledge/graph',
    purpose: '資料から取り出した用語・人・システムの関係を、図で見渡せます。',
    steps: [
      ['種類で絞る', '人物、システム、組織などを選んで表示を切り替えます。', t('システム', { exact: true, tag: 'main button' })],
      ['言葉で探す', '用語の名前で探します。', l('ラベル検索')],
      ['くわしく見る', '四角を押すと、説明と、出てきた資料が分かります。', t('有効在庫', { tag: 'main div, main text' })],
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
  },
  {
    id: 'rag-search', group, name: 'ナレッジ横断検索', menu: 'RAG索引', path: '/rag',
    purpose: 'このプロジェクトに入れた内容を、まとめて言葉で探します。',
    steps: [
      ['言葉で探す', '業務の名前、会話、資料の中身を、1か所で探せます。', l('プロジェクトナレッジを検索')],
      ['種類で絞る', '資料だけ、チャットだけ、のように切り替えます。', t('チャット', { exact: true, tag: 'main button' })],
      ['元の画面へ移る', '「元ページ」を押すと、その内容がある画面が開きます。', t('元ページ', { exact: true, nth: 0 })],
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
  },
]
