import { c, l, ring, t } from './dsl.mjs'

const group = '共通マスタ'
const add = t('追加', { exact: true, tag: 'main button' })

export default [
  {
    id: 'domains', group, name: '領域', path: '/domains',
    purpose: '業務の分け方を決めます。フローや課題は、この領域ごとに整理されます。',
    steps: [
      ['領域を追加する', '「調達」「出荷」のような、大きな分け方です。', l('領域名（例：受注')],
      ['サブ領域を追加する', '親の領域を選んで、細かい分け方を足します。', l('サブ領域名')],
      ['関係者とフローを見る', '領域ごとに、担当者・会議・業務フローが並びます。', t('発注業務（現状）')],
    ],
    video: [
      ['領域の名前を入れて、追加します。', async (s) => { await s.fill(l('領域名（例：受注'), '出荷'); await s.click(t('領域を追加', { exact: true })); await s.settle(300) }],
      ['細かい分け方は、親の領域を選んで追加します。', async (s) => { await s.choose(l('親領域'), '出荷'); await s.fill(l('サブ領域名'), '配送手配'); await s.click(t('サブ領域を追加')); await s.settle(300) }],
      ['領域には、担当者と会議、業務フローが並びます。', ring(t('発注業務（現状）'))],
    ],
  },
  {
    id: 'io-types', group, name: 'INPUT/OUTPUT', path: '/io-types',
    purpose: '業務で使う帳票や情報を登録し、フローやDFDで同じ名前を使います。',
    steps: [
      ['分類を選ぶ', '情報、物体、帳票の3つから選びます。', c('main select', { nth: 0 })],
      ['名前を入れて追加する', '「発注書」「在庫データ」などの名前です。', l('INPUT/OUTPUT 名')],
      ['実物を添付する', '左の矢印を開くと、帳票の見本を入れられます。', l('具体データ', { nth: 0 })],
    ],
    video: [
      ['分類を「帳票」にして、名前を入れます。', async (s) => { await s.choose(c('main select', { nth: 0 }), '帳票'); await s.fill(l('INPUT/OUTPUT 名'), '検品記録') }],
      ['「追加」を押すと、一覧に入ります。', async (s) => { await s.click(add); await s.settle(400) }],
      ['行を開くと、帳票の見本を添付できます。', async (s) => { await s.click(l('具体データ', { nth: 0 })); await s.settle(400) }],
    ],
  },
  {
    id: 'systems', group, name: 'システム', path: '/systems',
    purpose: '業務で使うシステムを、対象システムと周辺システムに分けて登録します。',
    steps: [
      ['種別を選ぶ', '作り直す側は対象、つなぐ側は周辺です。', c('main select', { nth: 0 })],
      ['名前を入れて追加する', '業務フローやKPIから選べるようになります。', l('システム名')],
      ['領域を選ぶ', 'どの業務で使うシステムかを決めます。', t('調達 / 発注', { tag: 'main button' })],
    ],
    video: [
      ['種別を「周辺システム」にして、名前を入れます。', async (s) => { await s.choose(c('main select', { nth: 0 }), '周辺システム'); await s.fill(l('システム名'), '会計システム') }],
      ['「追加」を押します。', async (s) => { await s.click(add); await s.settle(400) }],
      ['説明の欄に、役割を書いておきます。', async (s) => { await s.fill(l('説明（任意）', { nth: 1 }), '仕入先への支払いを管理する'); await s.away() }],
    ],
  },
  {
    id: 'constraints', group, name: '制約条件', path: '/constraints',
    purpose: '守るべき条件と、成り立つと仮定する条件を、分けて残します。',
    steps: [
      ['種別を選ぶ', '守る条件は「制約」、仮定は「前提条件」です。', c('main select', { nth: 0 })],
      ['内容を入れて追加する', '法令、予算、技術などの分類もつけられます。', l('制約条件（例')],
      ['絞って見る', '制約だけ、前提条件だけを表示できます。', t('前提条件', { tag: 'main button', nth: 0 })],
    ],
    video: [
      ['守る条件を書いて、分類をつけます。', async (s) => { await s.fill(l('制約条件（例'), '取引先の情報は社外に持ち出さない'); await s.fill(l('法令／社内規定'), '社内規定') }],
      ['「追加」を押すと、表に入ります。', async (s) => { await s.click(add); await s.settle(400) }],
      ['上のボタンで、前提条件だけに絞れます。', async (s) => { await s.click(t('前提条件', { tag: 'main button', nth: 0 })); await s.settle(300) }],
    ],
  },
  {
    id: 'data-source-locations', group, name: '一次データ所在', path: '/data-source-locations',
    purpose: 'まだ取り込んでいない元のデータが、どこにあるかを一覧にします。',
    steps: [
      ['置き場を登録する', '共有ドライブ、Box、紙の棚なども登録できます。', l('Box（社外共有）')],
      ['見られる人と注意点を書く', '誰が見られるか、いつ更新されるかを書きます。', l('PJメンバー全員', { nth: 0 })],
      ['承認する', '内容を確かめたら、右端の「承認する」を押します。', null],
    ],
    video: [
      ['置き場の名前と分類を入れて、追加します。', async (s) => { await s.fill(l('Box（社外共有）'), 'クレーム記録'); await s.fill(l('共有ドライブ／Chat', { nth: 0 }), '共有ドライブ'); await s.click(add); await s.settle(400) }],
      ['追加した行に、場所を書きます。', async (s) => { await s.fill(c('main input[placeholder="パス・URL"]', { nth: 1 }), '品質管理部/クレーム'); await s.away() }],
      ['内容を確かめたら、「承認する」を押します。', async (s) => { await s.click(t('承認する', { tag: 'main button', nth: 1 })); await s.settle(400) }],
    ],
  },
  {
    id: 'glossary', group, name: '用語集・用語対応表', path: '/glossary',
    purpose: '言葉の意味をそろえ、現場・DB・画面での呼び方の違いを対応づけます。',
    steps: [
      ['用語を追加する', '正式な名前と、正しい情報の出どころを書きます。', l('例：得意先')],
      ['呼び方を対応づける', '行を開いて、現場の呼び方やDBの項目名を足します。', l('用語対応を開く', { nth: 1 })],
      ['まとめて探す', '意味、別名、項目名のどれでも見つかります。', l('横断検索')],
    ],
    video: [
      ['現場の呼び方の「メーカー」で探します。', async (s) => { await s.fill(l('横断検索'), 'メーカー'); await s.settle(400) }],
      ['正式な用語の「仕入先」が見つかります。', ring(c('main tbody tr', { nth: 0 }))],
      ['開くと、現場やDBでの呼び方の対応が分かります。', async (s) => { await s.click(l('用語対応を開く', { nth: 0 })); await s.settle(400) }],
    ],
  },
  {
    id: 'roles', group, name: 'ロール', path: '/roles',
    purpose: '業務を担当する人やシステムを登録します。業務フローの帯になります。',
    steps: [
      ['ロールを追加する', '「購買部」「倉庫」などの担当を登録します。', t('ロール追加')],
      ['人かシステムかを選ぶ', 'システムの場合は、登録済みのシステムとつなぎます。', t('基幹システム', { nth: 0 })],
      ['色を決める', '業務フローの帯の色になります。', t('スイムレーンカラー', { nth: 0 })],
    ],
    video: [
      ['「ロール追加」を押します。', async (s) => { await s.click(t('ロール追加')); await s.settle(300) }],
      ['名前と説明を入れて、「作成」を押します。', async (s) => { await s.fill(l('顧客'), '経理部'); await s.fill(l('ロールの説明'), '仕入先への支払いを担当する'); await s.click(t('作成', { exact: true, tag: '[role=dialog] button' })); await s.settle(500) }],
      ['追加したロールは、業務フローの担当として選べます。', ring(t('経理部', { nth: 0 }))],
    ],
  },
  {
    id: 'meetings', group, name: '会議マスタ', path: '/meetings',
    purpose: '定例会議を登録し、関係者・領域・Googleの資料とつなぎます。',
    steps: [
      ['Googleの資料を読めるようにする', '表示されたアドレスを、資料の共有で「閲覧者」に追加します。', t('アドレスをコピー')],
      ['会議体を追加する', '目的、頻度、曜日、参加者を登録します。', t('会議体を追加', { nth: 0 })],
      ['関係者と領域を見る', '誰が出て、どの業務を扱う会議かが分かります。', t('対象ステークホルダー')],
    ],
    video: [
      ['Googleの資料を読むには、このアドレスを使います。', ring(t('gserviceaccount.com'))],
      ['コピーして、資料の「共有」で閲覧者に追加します。', async (s) => { await s.click(t('アドレスをコピー')) }],
      ['会議を増やすときは、「会議体を追加」を押します。', async (s) => { await s.click(t('会議体を追加', { nth: 0 })); await s.settle(400) }],
      ['会議名と頻度を入れて、保存します。', async (s) => { await s.fill(l('定例ステアリングコミッティ'), '倉庫ヒアリング'); await s.fill(l('週次／隔週／月次'), '隔週'); await s.click(t('保存', { exact: true, tag: 'button', nth: -1 })); await s.settle(500) }],
    ],
  },
  {
    id: 'meeting-occurrences', group, name: '実会議（議事録）', path: '/meeting-occurrences',
    purpose: '開いた会議ごとに、議事録・決定事項・次の作業を残します。',
    steps: [
      ['実会議を追加する', 'タイトル、会議帯、日時、出席者を入れます。', t('実会議を追加', { nth: 0 })],
      ['議事録と決定事項を書く', '行を開いて、議論の内容と決まったことを分けて書きます。', t('発注DX週次定例 第4回')],
      ['あとから探す', '決定事項や次の作業も、まとめて探せます。', l('実会議をキーワードで検索')],
    ],
    video: [
      ['会議を押すと、その回の記録が開きます。', async (s) => { await s.click(t('発注DX週次定例 第4回')); await s.settle(400) }],
      ['議事録、決定事項、次の作業を、分けて書きます。', async (s) => { await s.ring(l('担当・期限つき')) }],
      ['言葉で探すと、該当する会議だけが残ります。', async (s) => { await s.click(l('閉じる')); await s.settle(300); await s.fill(l('実会議をキーワードで検索'), 'EDI'); await s.settle(500) }],
    ],
  },
  {
    id: 'meeting-documents', group, name: 'ミーティングドキュメント', path: '/meeting-documents',
    purpose: '会議ごとの文書を画面で書くか、Googleの文書とつないで管理します。',
    steps: [
      ['招待するアドレスを確かめる', 'Googleの文書を読むときは、このアドレスを閲覧者に追加します。', t('gserviceaccount.com')],
      ['会議を選んで作成する', '会議名の右にある＋を押します。', l('発注DX週次定例 にドキュメントを作成')],
      ['書く、またはつなぐ', 'その場で書くか、GoogleのURLを貼ります。', t('左からドキュメントを選ぶか')],
    ],
    expected: ['meeting-documents'],
    video: [
      ['Googleの文書を使うときは、このアドレスを招待します。', ring(t('gserviceaccount.com'))],
      ['会議名の右にある、＋を押します。', async (s) => { await s.click(l('発注DX週次定例 にドキュメントを作成')); await s.settle(400) }],
      ['その場で書くか、Googleの文書とつなぐかを選びます。', async (s) => { await s.click(t('Google', { exact: true, tag: 'main button' })); await s.settle(300) }],
      ['その場で書くときは、名前をつけて「作成」を押します。', async (s) => { await s.click(t('共同編集', { tag: 'main button' })); await s.fill(l('タイトル'), '第5回の議事録'); await s.click(t('作成', { exact: true, tag: 'main button' })); await s.settle(900) }],
    ],
  },
]
