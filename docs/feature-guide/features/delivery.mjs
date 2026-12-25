import { c, l, ring, t } from './dsl.mjs'

const group = '推進'
const bar = (title) => c(`[data-bar][aria-label^="${title}"]`)
const tab = (name) => t(name, { exact: true, tag: 'main button' })
const gantt = { group, name: 'WBS/ガント', path: '/tasks/gantt' }

export default [
  {
    id: 'stakeholders', group, name: 'ステークホルダーマネジメント', path: '/stakeholder-management',
    purpose: '関わる人の立場・関心ごと・担当を整理し、誰に何をいつ伝えるかを決めます。',
    steps: [
      ['関係者を登録する', '所属、影響の大きさ、賛成か反対かを入れます。', t('ステークホルダーを追加', { tag: 'main button' })],
      ['担当の領域を決める', '実行する人、責任を持つ人などを領域ごとに選びます。', t('担当領域（RACI）')],
      ['伝え方を決める', '「会議・報告」で、誰に何をいつ伝えるかを表にします。', tab('会議・報告')],
    ],
    video: [
      ['関係者ごとに、影響の大きさと、賛成か反対かを入れます。', ring(t('影響度', { nth: 0 }))],
      ['「関心ごと」では、立場ごとの心配ごとを残します。', async (s) => { await s.click(tab('関心ごと')); await s.settle(400) }],
      ['「会議・報告」では、誰に何をいつ伝えるかを決めます。', async (s) => { await s.click(tab('会議・報告')); await s.settle(400) }],
      ['「導入状況」では、新しい仕組みを使えているかを記録します。', async (s) => { await s.click(tab('導入状況')); await s.settle(400) }],
    ],
  },
  {
    id: 'risks', group, name: 'リスクマネジメント', path: '/risk-management',
    purpose: '起こりそうな問題を先に書き出し、対応する人と方法を決めます。',
    steps: [
      ['リスクを書く', '「行を追加」で、何が起こりそうかを書きます。', t('行を追加', { tag: 'main button', nth: 0 })],
      ['起こりやすさと影響を選ぶ', '1から5で選ぶと、点数が計算されます。', t('4×4=16', { nth: 0 })],
      ['点数の高いものから対応する', '表のマスを押すと、そのリスクだけに絞れます。', l('確率4 × 影響4')],
    ],
    video: [
      ['色つきの表は、起こりやすさと影響の大きさです。', ring(t('確率×影響マトリクス'))],
      ['マスを押すと、そのリスクだけに絞れます。', async (s) => { await s.click(l('確率4 × 影響4')); await s.settle(400) }],
      ['行を押すと、対応の方法や担当者を編集できます。', async (s) => { await s.click(l('確率4 × 影響4')); await s.settle(300); await s.click(t('基幹システムの在庫テーブル', { nth: 0 })); await s.settle(500) }],
    ],
  },
  {
    id: 'tasks', group, name: 'タスク管理', path: '/tasks',
    purpose: 'やることを一覧にして、担当・期限・進み具合を管理します。',
    steps: [
      ['タスクを追加する', '名前、担当、期限、種別を入れます。', t('タスクを追加', { tag: 'main button' })],
      ['状態を変える', '一覧の左端で、未対応から完了まで切り替えます。', c('main tbody [role=combobox], main tbody button', { nth: 0 })],
      ['まとめて取り込む', 'BacklogやJiraのCSV、Excelから読み込めます。', t('取り込み', { exact: true, tag: 'main button' })],
    ],
    video: [
      ['「タスクを追加」を押します。', async (s) => { await s.click(t('タスクを追加', { tag: 'main button' })); await s.settle(500) }],
      ['名前と担当を入れて、追加します。', async (s) => { await s.fill(l('例：在庫マスタの設計'), '仕入先への説明資料をつくる'); await s.fill(l('例：山田'), '佐藤 美咲'); await s.click(t('追加', { exact: true, tag: '[role=dialog] button' })); await s.settle(700) }],
      ['担当や状態で絞って、必要なものだけを見られます。', async (s) => { await s.fill(l('キーワードで検索'), '佐藤'); await s.settle(500) }],
    ],
  },
  {
    id: 'kanban', group, name: '看板', path: '/tasks?view=board',
    purpose: 'タスクを状態ごとの列に並べ、止まっているものを見つけます。',
    steps: [
      ['カードを動かす', '隣の列に置くと、状態が変わります。', t('在庫データ連携IFの設計', { nth: 0 })],
      ['くわしく見る', 'カードの名前を押すと、内容と履歴が開きます。', t('GAP分析と課題の優先順位付け', { nth: 0 })],
      ['絞り込む', '担当やスプリントで、見る範囲を絞ります。', t('すべてのスプ', { nth: 0 })],
    ],
    video: [
      ['左から、未対応、処理中、処理済、完了の列です。', null],
      ['カードをつかんで、処理中の列に動かします。', async (s) => { await s.drag(t('マスタデータ移行計画の策定', { nth: 0 }), t('GAP分析と課題の優先順位付け', { nth: 0 }), { ms: 1200 }); await s.settle(700) }],
    ],
  },
  {
    id: 'agile', group, name: 'アジャイル', path: '/tasks/agile',
    purpose: '大きなまとまり（エピック）ごとに、ストーリーと進み具合を見ます。',
    steps: [
      ['エピックごとに見る', '中のストーリーと、ポイントの合計が出ます。', t('発注案の自動作成', { nth: 0 })],
      ['スプリントで絞る', '今回のスプリントだけを表示できます。', t('すべてのスプリント', { nth: 0 })],
      ['種別を決める', 'タスクの画面で、エピックやストーリーを選びます。', t('ストーリー', { exact: true, nth: 0 })],
    ],
    video: [
      ['エピックの中に、ストーリーやタスクが並びます。', ring(t('発注案の自動作成', { nth: 0 }))],
      ['右側に、ポイントの合計と、進み具合が出ます。', ring(t('SP 合計', { nth: 0 }))],
      ['スプリントを選ぶと、今回の分だけに絞れます。', async (s) => { await s.click(t('すべてのスプリント', { nth: 0 })); await s.settle(300); await s.click(t('スプリント1', { tag: '[role=option]' })); await s.settle(500) }],
    ],
  },
  {
    ...gantt, id: 'gantt-1', title: 'WBS/ガント（1）日程を決める',
    purpose: 'タスクを分け、日程を横棒で並べて、いつ終わるかを見ます。',
    steps: [
      ['横棒で日程を決める', '棒を動かすと日程が、端を動かすと期間が変わります。', bar('要件定義書の作成')],
      ['順番をつなぐ', '棒の右端の丸を、次のタスクまでドラッグします。', t('日程', { exact: true, tag: 'main button' })],
      ['見方を切り替える', 'エピック別、担当者別などの表示を保存できます。', t('エピック別', { tag: 'main button' })],
    ],
    video: [
      ['「新規」から、エピックやタスクを追加できます。', async (s) => { await s.click(t('新規', { exact: true, tag: 'main button', nth: 0 })); await s.settle(500) }],
      ['横棒をつかんで動かすと、日程が変わります。', async (s) => { await s.press('Escape'); await s.settle(300); await s.drag(bar('要件定義書の作成'), { by: [66, 0] }, { fromAt: [0.3, 0.5] }); await s.settle(700) }],
      ['右端を動かすと、期間が変わります。', async (s) => { await s.drag(bar('GAP分析と課題'), { by: [66, 0] }, { fromAt: [0.99, 0.5] }); await s.settle(700) }],
      ['タスクの名前を押すと、その場で書き換えられます。', async (s) => { await s.click(l('GAP分析と課題の優先順位付け', { nth: 1 })); await s.settle(300) }],
    ],
  },
  {
    ...gantt, id: 'gantt-2', title: 'WBS/ガント（2）順番と遅れを見る', slide: false,
    purpose: 'タスクの順番をつなぎ、遅れると全体が遅れる作業を見つけます。',
    video: [
      ['矢印は、前の作業が終わってから始めるという意味です。', async (s) => { await s.click(t('月', { exact: true, tag: 'main button' })); await s.settle(500) }],
      ['「日程」を開いて、クリティカルパスを選びます。', async (s) => { await s.click(t('日程', { exact: true, tag: 'main button' })); await s.settle(300); await s.click(t('クリティカルパス', { tag: '[role^=menuitem]' })); await s.settle(500) }],
      ['赤い棒が遅れると、終わる日も遅れます。', async (s) => { await s.press('Escape') }],
      ['計画の日程を記録しておくと、あとで差を比べられます。', async (s) => { await s.click(t('日程', { exact: true, tag: 'main button' })); await s.settle(300); await s.ring(t('今の日程をベースラインに記録')) }],
    ],
  },
  {
    ...gantt, id: 'gantt-3', title: 'WBS/ガント（3）見方を変える', slide: false,
    purpose: 'グループ、絞り込み、表示する列を変えて、見方を保存します。',
    video: [
      ['上のタブで、保存した見方に切り替えます。', async (s) => { await s.click(t('エピック別', { tag: 'main button' })); await s.settle(600) }],
      ['「グループ」で、担当者ごとや状態ごとに分けられます。', async (s) => { await s.click(t('グループ', { tag: 'main button' })); await s.settle(300); await s.click(t('担当者', { exact: true, tag: '[role^=menuitem]' })); await s.settle(600) }],
      ['「絞り込み」で、期限切れだけを見られます。', async (s) => { await s.press('Escape'); await s.settle(200); await s.click(t('絞り込み', { tag: 'main button' })); await s.settle(400) }],
      ['「列」で、表に出す項目を選びます。', async (s) => { await s.press('Escape'); await s.settle(200); await s.click(t('列', { exact: true, tag: 'main button' })); await s.settle(400) }],
    ],
  },
  {
    id: 'history', group, name: '変更履歴', path: '/history',
    purpose: 'いつ、誰が、何を変えたかを、あとから確かめられます。',
    steps: [
      ['種類で絞る', 'タスク、業務フローなど、変えたものの種類で絞ります。', l('対象種別で絞り込み')],
      ['操作で絞る', '作成、更新、削除を選べます。', l('アクションで絞り込み')],
      ['内容を見る', '「内容を表示」で、入力された中身が分かります。', t('内容を表示', { nth: 0 })],
    ],
    video: [
      ['変更は、自動で記録されます。', ring(c('main tbody tr', { nth: 0 }))],
      ['「更新」だけに絞ることもできます。', async (s) => { await s.choose(l('アクションで絞り込み'), '更新'); await s.settle(500) }],
      ['「内容を表示」を押すと、変更の中身が分かります。', async (s) => { await s.click(t('内容を表示', { nth: 0 })); await s.settle(400) }],
    ],
  },
  {
    id: 'daily-digests', group, name: '日次ダイジェスト', path: '/daily-digests',
    purpose: 'その日のチャットや資料の動きを、1日1件の要約で残します。',
    steps: [
      ['その日の分を作る', '日付とタイトルを入れて、追加します。', t('追加', { exact: true, tag: 'main button' })],
      ['読んで確かめる', '行を開くと、要約の本文が出ます。', t('在庫連携の仕様が届いた')],
      ['承認する', '内容が正しければ承認します。', t('未承認', { nth: 0 })],
    ],
    video: [
      ['行を開くと、その日の要約が読めます。', async (s) => { await s.click(t('在庫連携の仕様が届いた')); await s.settle(500) }],
      ['読んで正しければ、「承認する」を押します。', async (s) => { await s.click(t('承認する', { tag: 'main button', nth: 0 })); await s.settle(600) }],
    ],
  },
]
