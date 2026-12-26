// 撮影用の追加データ。seed-demo（発注業務DX）に無い機能のぶんを、画面と同じ API で登録する。
// 何度実行しても増えないよう、すでに用語集があれば何もしない。
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { API, CHROME, WORK, loadPuppeteer } from './lib/common.mjs'
import { DEMO_IMAGES } from './lib/stage.mjs'
import { project } from './lib/project.mjs'

const login = await fetch(`${API}/api/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: process.env.GUIDE_EMAIL, password: process.env.GUIDE_PASSWORD }),
}).then((response) => response.json())
const auth = { Authorization: `Bearer ${login.accessToken}` }
const projectId = await project({ token: login.accessToken })

async function call(method, path, body) {
  const form = body instanceof FormData
  const response = await fetch(`${API}/api${path}`, {
    method,
    headers: form ? auth : { ...auth, 'Content-Type': 'application/json' },
    body: form ? body : body && JSON.stringify(body),
  })
  const text = await response.text()
  if (!response.ok) throw new Error(`${method} ${path} → ${response.status} ${text.slice(0, 300)}`)
  return text ? JSON.parse(text) : null
}
const get = (path) => call('GET', path)
const post = (path, body) => call('POST', path, body)
const put = (path, body) => call('PUT', path, body)
const P = `/projects/${projectId}`
const day = (offset) => {
  const date = new Date(Date.now() + 9 * 3600_000 + offset * 86400_000)
  return date.toISOString().slice(0, 10)
}

if ((await get(`${P}/glossary-terms`)).length > 0) {
  console.log('追加データは登録済みです')
  process.exit(0)
}

// ---- 用語集 ----
const terms = [
  ['CPT-001', '発注', '仕入先へ商品の納入を依頼すること。発注書1枚が1件', '基幹システム', '取引', [['ALIAS', '現場', '注文'], ['DB', '基幹DB', 'purchase_orders'], ['SCREEN', '発注入力', '発注番号']]],
  ['CPT-002', '仕入先', '原材料・資材を供給する取引先', '仕入先マスタ', '取引先', [['ALIAS', '現場', 'メーカー'], ['DB', '基幹DB', 'suppliers'], ['FORBIDDEN', null, '業者']]],
  ['CPT-003', '有効在庫', '実在庫から引当済みの数を引いた、出荷できる数', '基幹システム', '在庫', [['ALIAS', '現場', '使える在庫'], ['DB', '基幹DB', 'inventory.available_qty']]],
  ['CPT-004', '発注点', 'この数を下回ったら発注する、と決めた在庫数', '発注台帳（Excel）', '在庫', [['ALIAS', '現場', 'ライン'], ['DB', '基幹DB', 'products.reorder_point']]],
  ['CPT-005', '検収', '納品された品物を発注内容と照らし合わせ、受け入れること', '納品書', '取引', [['ALIAS', '現場', '荷受け'], ['SCREEN', '入荷登録', '検収済み']]],
]
for (const [index, [termCode, name, definition, sourceOfTruth, category, mappings]] of terms.entries()) {
  await post(`${P}/glossary-terms`, {
    termCode, name, definition, sourceOfTruth, category, order: index, status: index < 4 ? 'APPROVED' : 'DRAFT',
    mappings: mappings.map(([context, systemName, value], order) => ({ context, value, order, ...(systemName ? { systemName } : {}) })),
  })
}

// ---- 一次データ所在 ----
for (const [index, row] of [
  { name: '発注台帳（Excel）', category: '共有ドライブ', path: '購買部/発注/発注台帳.xlsx', description: '日々の発注を記録した台帳', visibility: '購買部', freshnessNote: '毎日更新。担当者ごとに列の使い方が違う' },
  { name: '仕入先との契約書', category: 'Box', path: '契約/仕入先', description: '取引基本契約と単価表', visibility: '購買部・法務', freshnessNote: '単価表は年1回更新' },
  { name: '棚卸し結果', category: '共有ドライブ', path: '倉庫/棚卸し', description: '月次の実地棚卸しの結果', visibility: '倉庫・購買部', freshnessNote: '翌月5日に確定' },
  { name: '発注書の控え', category: '紙', path: '購買部キャビネットB', description: 'FAXで送った発注書の控え', visibility: '購買部', freshnessNote: '1年保管。電子化していない' },
].entries()) await post(`${P}/data-source-locations`, { ...row, order: index })

// ---- 実会議・日次ダイジェスト ----
const meetings = await get(`${P}/meetings`)
const weekly = meetings.find((item) => item.name.includes('週次')) ?? meetings[0]
for (const [offset, title, minutes, decisions, nextActions] of [
  [-10, '発注DX週次定例 第3回', '現状フローのレビューを実施。FAX送信後の控えの保管と台帳への二重入力に、週5時間かかっていることを確認した。', '・発注書はEDI送信を第一候補にする\n・台帳への二重入力をなくす', '・仕入先30社へEDI対応状況を確認する（佐藤）\n・在庫データの項目定義を依頼する（山本）'],
  [-3, '発注DX週次定例 第4回', 'GAP6件の優先順位を確認。在庫データの連携方法が未確定で、要件定義の期日に影響する見込み。', '・在庫連携は夜間バッチで設計を進める\n・トライアルは主要5品目に限定する', '・連携項目の一覧を作成する（高橋）\n・トライアル対象の5品目を決める（田中）'],
]) {
  await post(`${P}/meeting-occurrences`, {
    title, meetingId: weekly?.id, heldAt: `${day(offset)}T10:00:00+09:00`, attendees: '田中 誠、佐藤 美咲、高橋 健、山本 玲奈',
    agenda: '1. 進捗確認 2. 課題の確認 3. 今週の作業', minutes, decisions, nextActions,
  })
}
for (const [offset, title, content] of [
  [-1, '在庫連携の仕様が届いた', '・ベンダーから在庫テーブルの項目定義書を受領\n・仕入先12社からEDI対応の回答あり（対応可 8社）\n・要件定義書の第2章までレビュー完了'],
  [-2, '要件定義のレビュー', '・承認フローの金額しきい値を10万円で合意\n・発注点の計算方法は、過去2年の実績で検証する'],
]) await post(`${P}/daily-digests`, { date: day(offset), title, content, sources: 'メール 6件 / 共有ドライブ 3件' })

// ---- データカタログ・CRUD ----
const objects = await get(`${P}/data-objects`).then((result) => result.objects ?? result)
const objectId = (name) => objects.find((item) => item.name === name)?.id
const tables = {}
for (const [name, displayName, object, columns] of [
  ['suppliers', '仕入先', '仕入先', [['id', '仕入先ID', 'UUID', 'pk'], ['name', '仕入先名', 'STRING'], ['fax_number', 'FAX番号', 'STRING'], ['edi_enabled', 'EDI対応', 'BOOLEAN']]],
  ['products', '商品', '商品', [['id', '商品ID', 'UUID', 'pk'], ['supplier_id', '仕入先ID', 'UUID', 'suppliers'], ['name', '商品名', 'STRING'], ['reorder_point', '発注点', 'INTEGER']]],
  ['inventory', '在庫', '在庫', [['product_id', '商品ID', 'UUID', 'products'], ['available_qty', '有効在庫', 'INTEGER'], ['updated_at', '更新日時', 'DATETIME']]],
  ['purchase_orders', '発注', '発注', [['id', '発注ID', 'UUID', 'pk'], ['supplier_id', '仕入先ID', 'UUID', 'suppliers'], ['status', 'ステータス', 'STRING'], ['ordered_at', '発注日', 'DATETIME']]],
  ['purchase_order_lines', '発注明細', '発注明細', [['id', '明細ID', 'UUID', 'pk'], ['purchase_order_id', '発注ID', 'UUID', 'purchase_orders'], ['product_id', '商品ID', 'UUID', 'products'], ['quantity', '数量', 'INTEGER']]],
  ['receipts', '入荷', '入荷', [['id', '入荷ID', 'UUID', 'pk'], ['purchase_order_id', '発注ID', 'UUID', 'purchase_orders'], ['inspected_at', '検収日時', 'DATETIME']]],
]) {
  const table = await post('/tables', { projectId, name, displayName, description: `${displayName}を管理するテーブル`, tags: ['発注'] })
  tables[name] = { ...table, columns: [] }
  for (const [order, [column, label, dataType, key]] of columns.entries()) {
    tables[name].columns.push(await post(`/tables/${table.id}/columns`, {
      name: column, displayName: label, dataType, order, isNullable: false,
      ...(key === 'pk' ? { isPrimaryKey: true } : key ? { isForeignKey: true, foreignKeyTable: key, foreignKeyColumn: 'id' } : {}),
    }))
  }
  if (objectId(object)) await put(`/tables/${table.id}/data-object`, { dataObjectId: objectId(object) })
}
const roles = await get(`/roles/project/${projectId}`)
const human = roles.filter((role) => role.type === 'HUMAN')
const buyer = human.find((role) => role.name.includes('購買')) ?? human[0]
const warehouse = human.find((role) => role.name.includes('倉庫')) ?? buyer
for (const [table, role, operations] of [
  ['purchase_orders', buyer, ['CREATE', 'READ', 'UPDATE']], ['purchase_order_lines', buyer, ['CREATE', 'READ', 'UPDATE', 'DELETE']],
  ['suppliers', buyer, ['READ', 'UPDATE']], ['products', buyer, ['READ']], ['inventory', buyer, ['READ']],
  ['inventory', warehouse, ['READ', 'UPDATE']], ['receipts', warehouse, ['CREATE', 'READ', 'UPDATE']], ['purchase_orders', warehouse, ['READ']],
]) for (const operation of operations) await post('/tables/crud-mappings', { columnId: tables[table].columns[0].id, roleId: role.id, operation })
for (const [order, [value, label]] of [['DRAFT', '下書き'], ['APPROVED', '承認済み'], ['SENT', '送信済み'], ['RECEIVED', '検収済み']].entries()) {
  await post(`/tables/${tables.purchase_orders.id}/statuses`, { value, label, order })
}

// ---- 要求定義 ----
const parent = await post('/requirements', { projectId, title: '発注書を自動で作成する', description: '在庫と需要予測から発注案を作り、担当者は例外だけを直す', type: 'FUNCTIONAL', priority: 'HIGH', status: 'APPROVED' })
for (const row of [
  { title: '発注点を下回った商品を一覧で表示する', type: 'FUNCTIONAL', priority: 'HIGH', status: 'APPROVED' },
  { title: '10万円以上の発注は購買部長の承認を必要とする', type: 'BUSINESS_RULE', priority: 'HIGH', status: 'REVIEW' },
]) await post('/requirements', { projectId, parentId: parent.id, ...row })
for (const row of [
  { title: '発注書をEDIで仕入先へ送る', description: 'EDIに対応していない仕入先には、従来どおりFAXで送る', type: 'INTERFACE', priority: 'HIGH', status: 'REVIEW' },
  { title: '在庫データを毎晩取り込む', description: '翌朝8時までに最新の有効在庫を反映する', type: 'DATA', priority: 'MEDIUM', status: 'DRAFT' },
  { title: '発注一覧を3秒以内に表示する', type: 'NON_FUNCTIONAL', priority: 'MEDIUM', status: 'DRAFT' },
]) await post('/requirements', { projectId, ...row })

// ---- 俯瞰マトリクス ----
const { matrix } = await post(`${P}/overview-matrices`, { name: '仕入先の種類 × 発注の方法', purpose: 'どの仕入先に、どの方法で発注するかの抜けを確認する' })
await put(`/overview-matrices/${matrix.id}`, {
  axes: [
    { axisIndex: 0, name: '仕入先の種類', items: ['原材料メーカー', '包装資材', '物流資材', '地元の農家'].map((label, order) => ({ id: `r${order}-${matrix.id}`, label, order })) },
    { axisIndex: 1, name: '発注の方法', items: ['EDI', 'FAX', '電話', 'メール'].map((label, order) => ({ id: `c${order}-${matrix.id}`, label, order })) },
  ],
  cells: [[0, 0, '○'], [0, 1, '○'], [1, 0, '○'], [1, 3, '○'], [2, 1, '○'], [3, 1, '○'], [3, 2, '○']].map(([r, c, value]) => ({ rowItemId: `r${r}-${matrix.id}`, colItemId: `c${c}-${matrix.id}`, value })),
})

// ---- タスク: エピック・スプリント ----
const sprint = (index) => `スプリント${index}`
const epics = []
for (const [title, startDate, dueDate] of [['発注案の自動作成', day(5), day(60)], ['EDI送信', day(20), day(75)]]) {
  epics.push(await post(`${P}/tasks`, { title, issueType: 'EPIC', status: 'OPEN', priority: 'HIGH', startDate, dueDate, assigneeName: '高橋 健（IPLoT）' }))
}
for (const [epic, title, points, index, from, to, status, assigneeName] of [
  [0, '発注点を下回った商品が一覧でわかる', 5, 1, 5, 14, 'IN_PROGRESS', '山本 玲奈（未来ERP）'],
  [0, '発注案の数量を画面で直せる', 3, 1, 12, 18, 'OPEN', '佐藤 美咲'],
  [0, '10万円以上の発注に承認が必要になる', 5, 2, 19, 32, 'OPEN', '山本 玲奈（未来ERP）'],
  [1, '発注書がEDIで仕入先に届く', 8, 2, 20, 33, 'OPEN', '山本 玲奈（未来ERP）'],
  [1, 'EDI未対応の仕入先にはFAXで送れる', 3, 3, 34, 45, 'OPEN', '佐藤 美咲'],
]) {
  await post(`${P}/tasks`, {
    title, issueType: 'STORY', epicId: epics[epic].id, storyPoints: points, sprint: sprint(index), status, priority: 'MEDIUM',
    startDate: day(from), dueDate: day(to), assigneeName, progress: status === 'IN_PROGRESS' ? 30 : 0,
  })
}

// ---- 詳細フロー（TOBE の「発注案を確認・承認」の中身） ----
const tobe = await get(`/business-flows/${(await get(`/business-flows/project/${projectId}`)).find((flow) => flow.kind === 'TOBE').id}`)
const approve = tobe.nodes.find((node) => node.label.includes('確認・承認'))
const { childFlow } = await post(`/business-flows/${tobe.id}/nodes/${approve.id}/child-flow`, { name: '発注案の確認・承認（詳細）', description: '発注案が届いてから、承認が終わるまで' })
await post(`/business-flows/${childFlow.id}/graph`, {
  nodes: [
    { key: 'start', label: '発注案が届く', type: 'START', roleName: '購買部' },
    { key: 'check', label: '発注案の数量を確かめる', type: 'PROCESS', roleName: '購買部', processingTime: '約5分' },
    { key: 'fix', label: '例外の数量だけを直す', type: 'MANUAL_OPERATION', roleName: '購買部', processingTime: '約10分' },
    { key: 'limit', label: '10万円以上か', type: 'DECISION', roleName: '基幹システム' },
    { key: 'approve', label: '部長が承認する', type: 'PROCESS', roleName: '購買部' },
    { key: 'send', label: '承認済みとして登録', type: 'SYSTEM_INTEGRATION', roleName: '基幹システム' },
    { key: 'end', label: '完了', type: 'END', roleName: '基幹システム' },
  ],
  edges: [
    { from: 'start', to: 'check' }, { from: 'check', to: 'fix' }, { from: 'fix', to: 'limit' }, { from: 'limit', to: 'approve', label: '10万円以上' },
    { from: 'limit', to: 'send', label: '10万円未満' }, { from: 'approve', to: 'send' }, { from: 'send', to: 'end' },
  ],
})

// ---- 画面イメージ ----
mkdirSync(join(WORK, 'demo'), { recursive: true })
const puppeteer = loadPuppeteer()
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1200, height: 720 } })
const page = await browser.newPage()
const screen = (title, head, rows, button) => `<body style="margin:0;font:16px 'Hiragino Sans',sans-serif;background:#f3f5f8;color:#223"><header style="background:#1f4e79;color:#fff;padding:16px 28px;font-size:20px">発注管理システム</header><main style="padding:28px"><h1 style="font-size:24px;margin:0 0 20px">${title}</h1><table style="width:100%;border-collapse:collapse;background:#fff">${[head, ...rows].map((row, i) => `<tr>${row.map((cell) => `<td style="border:1px solid #d5dbe3;padding:14px 16px;${i ? '' : 'background:#e8eef5;font-weight:600'}">${cell}</td>`).join('')}</tr>`).join('')}</table><button style="margin-top:24px;padding:12px 28px;background:#1f4e79;color:#fff;border:0;border-radius:6px;font-size:16px">${button}</button></main>`
for (const [slug, caption, html] of [
  ['/orders/new', '発注入力', screen('発注入力', ['商品', '有効在庫', '発注点', '発注数'], [['小麦粉 25kg', '12', '20', '30'], ['砂糖 20kg', '8', '15', '20'], ['包装フィルム', '140', '200', '100']], '承認を依頼する')],
  ['/orders/approve', '発注承認', screen('発注承認', ['発注番号', '仕入先', '金額', '状態'], [['PO-0131', '北海製粉', '184,000円', '承認待ち'], ['PO-0132', '東洋パック', '62,000円', '承認不要']], 'まとめて承認')],
  ['/inventory', '在庫一覧', screen('在庫一覧', ['商品', '実在庫', '引当済み', '有効在庫'], [['小麦粉 25kg', '20', '8', '12'], ['砂糖 20kg', '15', '7', '8'], ['包装フィルム', '200', '60', '140']], 'CSVで書き出す')],
]) {
  await page.setContent(html)
  const file = `${slug.slice(1).replaceAll('/', '-')}.png`
  await page.screenshot({ path: join(WORK, 'demo', file) })
  await post(`${P}/page-screenshots/link`, { source: 'IMAGE_URL', slug, caption, linkUrl: DEMO_IMAGES + file })
}
await browser.close()
console.log('追加データを登録しました', { projectId, roles: roles.map((role) => `${role.name}:${role.type}`) })
