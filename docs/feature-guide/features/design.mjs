import { c, l, ring, t } from './dsl.mjs'

const group = '設計'

export default [
  {
    id: 'tobe', group, name: 'TOBE管理', path: '/tobe',
    purpose: 'あるべき姿と、そこに近づくための打ち手を決めます。',
    steps: [
      ['あるべき姿の業務フローを作る', '現状の業務フローと対応づけます。', t('あるべき姿を追加')],
      ['打ち手と効果を書く', '「発注ミス 月10件→2件」のように書きます。', t('未来ERP導入', { nth: 0 })],
      ['段階に分ける', '3か月、1年、3年のどこでやるかを決めます。', t('段階設計（TOBE3段階）')],
    ],
    video: [
      ['あるべき姿の業務フローを、現状のフローと対応づけます。', ring(c('main select', { nth: 0 }))],
      ['下の表に、あるべき姿と打ち手、期待する効果を書きます。', async (s) => { await s.click(t('ハンディ検品', { nth: 0 })); await s.settle(500) }],
    ],
  },
  {
    id: 'roadmap', group, name: 'ロードマップ', path: '/roadmap',
    purpose: '打ち手や課題を、3か月・1年・3年の列に分けて、順番を決めます。',
    steps: [
      ['カードを動かす', 'カードをつかんで、進める時期の列に置きます。', t('ハンディ検品', { nth: 0 })],
      ['列を変える', '列の名前は、案件に合わせて変えられます。', t('フェーズ追加')],
      ['対応する課題を見る', 'カードの「GAP」を押すと、もとの課題が出ます。', t('GAP 5件', { nth: 0 })],
    ],
    video: [
      ['カードをつかんで、進める時期の列に動かします。', async (s) => { await s.drag(t('発注データとの自動マッチング', { nth: 0 }), t('ハンディ検品', { nth: 0 }), { ms: 1100 }); await s.settle(600) }],
      ['「GAP」を押すと、もとになった課題が出ます。', async (s) => { await s.click(t('GAP 5件', { nth: 0 })); await s.settle(400) }],
      ['表示は、打ち手、課題、両方から選べます。', async (s) => { await s.click(t('両方', { exact: true, tag: 'main button' })); await s.settle(500) }],
    ],
  },
  {
    id: 'requirements', group, name: '要求定義', path: '/requirements',
    purpose: 'システムに求めることを、番号をつけて残します。',
    steps: [
      ['要求を追加する', '名前、説明、種別、優先度を入れます。', t('要求を追加', { tag: 'main button' })],
      ['文章から作る', '「AIで生成」に議事録などを貼ると、要求の案ができます。', t('AIで生成', { tag: 'main button' })],
      ['状態を見る', '下書き、レビュー中、承認済が分かります。', t('レビュー中', { nth: 0 })],
    ],
    video: [
      ['「要求を追加」を押します。', async (s) => { await s.click(t('要求を追加', { tag: 'main button' })); await s.settle(500) }],
      ['名前と説明を書いて、追加します。', async (s) => { await s.fill(l('ユーザー登録機能'), '承認の履歴を残す'); await s.fill(l('要求の詳細な説明'), '誰がいつ承認したかを、発注ごとに確かめられる'); await s.click(t('追加', { exact: true, tag: '[role=dialog] button' })); await s.settle(700) }],
      ['行を開くと、細かい要求と関連する情報が出ます。', async (s) => { await s.click(t('発注書を自動で作成する')); await s.settle(500) }],
    ],
  },
  {
    id: 'crud-matrix', group, name: 'CRUD表', path: '/crud-matrix',
    purpose: '誰が、どのデータを、作成・参照・更新・削除できるかを表にします。',
    steps: [
      ['マスを押して決める', 'C・R・U・Dを押すと、つけたり外したりできます。', t('発注明細', { nth: 0 })],
      ['機能の一覧を見る', '表の内容から、必要な機能が自動で並びます。', t('機能一覧（自動生成）', { nth: 0 })],
      ['ほかの表に切り替える', '業務、API、ステータスとの対応も確かめられます。', t('API×ロール', { tag: 'main button' })],
    ],
    video: [
      ['縦がデータ、横が担当です。マスを押して権限を決めます。', async (s) => { await s.ring(c('main table', { nth: 0 })) }],
      ['下には、必要な機能の一覧が自動でできます。', async (s) => { await s.scroll(c('main table', { nth: 0 }), 500); await s.ring(t('機能一覧（自動生成）', { nth: 0 })) }],
      ['上のボタンで、業務やAPIごとの表に切り替えられます。', async (s) => { await s.click(t('業務×CRUD', { tag: 'main button' })); await s.settle(600) }],
    ],
  },
  {
    id: 'overview-matrix', group, name: '俯瞰思考', path: '/overview-matrix',
    purpose: '2つの軸で表を作り、検討の抜けや重なりを見つけます。',
    steps: [
      ['表を作る', '名前と、何の抜けを防ぎたいかを書きます。', t('新規作成', { tag: 'main button' })],
      ['軸を決める', '縦と横に、分け方を並べます。', t('仕入先の種類')],
      ['マスを埋める', '空いているマスが、まだ考えていないところです。', t('自由記述')],
    ],
    video: [
      ['作成済みの表を開きます。', async (s) => { await s.click(t('仕入先の種類')); await s.settle(1000) }],
      ['縦と横の組み合わせごとに、内容を書きます。', null],
      ['空いているマスが、まだ考えていないところです。', null],
    ],
  },
  {
    id: 'business-kpi', group, name: '業務KPI', path: '/business-kpi',
    purpose: '業務がよくなったかを確かめる数字を決めて、進み具合を見ます。',
    steps: [
      ['指標を追加する', '名前、計算のしかた、単位を決めます。', t('手動で追加', { tag: 'main button' })],
      ['3つの数字を入れる', '始めたときの値、今の値、目標の値です。', t('発注ミス件数', { nth: 0 })],
      ['業務とつなぐ', 'どの業務フローの指標かを選びます。', t('発注業務（あるべき）', { nth: 0 })],
    ],
    video: [
      ['指標ごとに、始めの値、今の値、目標の値が並びます。', ring(t('発注ミス件数', { nth: 0 }))],
      ['「手動で追加」から、新しい指標を作ります。', async (s) => { await s.click(t('手動で追加', { tag: 'main button' })); await s.settle(500) }],
      ['名前と、計算のしかたを決めます。', async (s) => { await s.fill(l('KPI名'), '納期の遅れ率'); await s.fill(l('例: 欠品率'), '納期の遅れ率 = 遅れた発注の数 ÷ 発注の数 × 100') }],
      ['目標の値と、確かめる頻度を入れて、作成します。', async (s) => { await s.click(t('作成', { exact: true, tag: '[role=dialog] button' })); await s.settle(700) }],
    ],
  },
  {
    id: 'ai-accuracy', group, name: 'AI精度指標', path: '/ai-accuracy',
    purpose: 'AIを使う機能が、どれだけ正しく動いているかを数字で確かめます。',
    steps: [
      ['システムを選ぶ', 'AIを使うシステムを選ぶと、よく使う指標が出ます。', t('システムを選択', { nth: 0 })],
      ['指標を追加する', 'プリセットを押すと、下書きとして入ります。', t('プリセットから追加')],
      ['採用して測る', '「採用」を押して、定期的に値を入れます。', t('採用', { exact: true, tag: 'main button' })],
    ],
    video: [
      ['AIを使うシステムを選ぶと、よく使う指標が出ます。', async (s) => { await s.choose(c('main select', { nth: 0 }), '未来ERP'); await s.settle(500) }],
      ['下書きの指標は、「採用」を押すと運用中になります。', async (s) => { await s.click(t('採用', { exact: true, tag: 'main button' })); await s.settle(600) }],
    ],
  },
]
