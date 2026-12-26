import { c, dialog, dialogButton, l, pause, points, t } from '../dsl.mjs'

const tables = ['在庫', '商品', '発注明細', '発注', '入荷', '仕入先']
const roles = ['営業部', '購買部', '倉庫', '基幹システム', '未来ERP']
/** 1つめの表のマス。縦がデータ、横が担当。 */
const cell = (table, role) => c(`main tbody tr:nth-child(${tables.indexOf(table) + 1}) td:nth-child(${roles.indexOf(role) + 2})`)
/** 表を切り替えるボタン。 */
const tab = (text) => t(text, { tag: 'main .inline-flex button' })
/** マスを押すと開く小さな画面の、操作1つ分の欄。 */
const op = (text) => t(text, { exact: true, tag: '[role="dialog"] label span' })
const grid = c('main table')
const legend = c('main div.text-xs.text-gray-500', { nth: 0 })
const feature = (text) => t(text, { tag: 'main li' })
const warnings = t('設計バグ・権限チェック', { tag: 'main .text-sm' })
/** 「発注」の状態の表で、承認済みの行と購買部の列が交わるマス。 */
const status = (row, role) => c(`main .space-y-6 .space-y-6 table tbody tr:nth-child(${row}) td:nth-child(${roles.indexOf(role) + 2}) button`)

const uses = points('CRUD表を使う場面', ['新しいシステムに必要な機能を洗い出す', '誰に何を許すか、権限を決める', 'データの形を変えるとき、影響する業務を調べる'])

/** 拡大中に画面の外の要素を探しても、字幕ごと横にずれないようにする。 */
const steady = (s) => s.page.addStyleTag({ content: 'html{overflow:hidden}body{position:fixed;overflow:clip}' })

export default {
  purpose: '誰が、どのデータを、作成・参照・更新・削除できるかを表にします。機能の洗い出しから、権限の点検まで説明します。',
  // 業務フローごとの表が空にならないよう、発注業務で使う操作を、業務フローに結び付けて登録しておく。
  prepare: async (ctx) => {
    const all = await ctx.get(`/tables/project/${ctx.id}?include=columns`)
    const people = await ctx.get(`/roles/project/${ctx.id}`)
    const buyer = people.find((item) => item.name === '購買部').id
    const warehouse = people.find((item) => item.name === '倉庫').id
    for (const [flow, name, roleId, operations] of [
      [ctx.asis, '在庫', buyer, ['READ']], [ctx.asis, '発注', buyer, ['CREATE', 'READ']], [ctx.asis, '仕入先', buyer, ['READ']], [ctx.asis, '入荷', warehouse, ['CREATE']],
      [ctx.tobe, '在庫', buyer, ['READ']], [ctx.tobe, '在庫', warehouse, ['UPDATE']], [ctx.tobe, '発注', buyer, ['READ', 'UPDATE']], [ctx.tobe, '入荷', warehouse, ['CREATE', 'UPDATE']],
    ]) for (const operation of operations) {
      const { columns } = all.find((item) => item.displayName === name)
      await ctx.post('/tables/crud-mappings', { columnId: columns[0].id, operation, roleId, flowId: flow.id ?? flow })
    }
  },
  chapters: [
    { title: 'CRUD表でできること', video: [
      ['CRUD表の使い方を、くわしく説明します。', async (s, ctx) => { await steady(s); await s.open(`${ctx.base}/crud-matrix`) }],
      ['CRUDとは、データに対する4つの操作、作成、参照、更新、削除のことです。', async (s) => { await s.look(legend, 2, { at: [0.3, 0.5] }); await s.ring(legend) }],
      ['この表では、誰が、どのデータに、どの操作をするのかを決めます。', async (s) => { await s.look(null); await s.ring(grid) }],
      ['発注を新しく作れるのは購買部だけ、といった決まりを、1枚で見渡せます。', async (s) => { await s.ring(c('main tbody tr:nth-child(4)')) }],
      ['使う場面は、大きく3つあります。', uses(0)],
      ['1つめは、新しいシステムに、必要な機能を洗い出すときです。', uses(1)],
      ['2つめは、誰に何を許すか、権限を決めるときです。', uses(2)],
      ['3つめは、データの形を変えるときに、影響する業務を調べるときです。', uses(3)],
    ] },
    { title: '表の読み方', video: [
      ['では、表の読み方です。', null],
      ['縦に並ぶのがデータです。画面では「エンティティ」と呼びます。', async (s) => { await s.look(c('main tbody tr:nth-child(3) td'), 1.6); await s.trace([c('main tbody tr:nth-child(1) td'), c('main tbody tr:nth-child(6) td')], { ms: 900, stay: 400 }) }],
      ['横に並ぶのは「ロール」、つまり部署やシステムなどの担当です。', async (s) => { await s.look(c('main thead th:nth-child(4)'), 1.4, { at: [0.5, 1.5] }); await s.trace([c('main thead th:nth-child(2)'), c('main thead th:nth-child(6)')], { ms: 1000, stay: 400 }) }],
      ['色の付いた文字が、できる操作です。発注の行で、購買部の所を見てみます。', async (s) => { await s.look(cell('発注', '購買部'), 2.1); await s.ring(cell('発注', '購買部')) }],
      ['作成、参照、更新の3つに、色が付いています。削除は薄いので、できません。', async (s) => { await pause(300)(s); await s.trace([cell('発注', '購買部')], { ms: 900 }) }],
      ['「更新」は、今あるデータを書き換えることです。数や日付を直すときに使います。', async (s) => { await s.look(legend, 2, { at: [0.3, 0.5] }); await s.ring(c('main div.text-xs.text-gray-500 > span:nth-child(3)')) }],
      ['倉庫は、参照だけです。入荷したときに、発注の内容を見比べるためです。', async (s) => { await s.look(cell('発注', '倉庫'), 1.9); await s.ring(cell('発注', '倉庫')) }],
      ['横線だけのマスは、まだ何も決まっていないか、使わない組み合わせです。', async (s) => { await s.look(cell('発注', '営業部'), 1.8); await s.ring(cell('発注', '営業部')) }],
    ] },
    { title: 'マスを埋める', video: [
      ['次は、マスを埋めてみます。', async (s, ctx) => { await s.open(ctx.base) }],
      ['左のメニューから「CRUD表」を開きます。', async (s) => { await s.menu('CRUD表'); await s.find(c('main tbody tr'), { timeout: 15000 }) }],
      ['営業部も、在庫の数を見られるようにします。交わるマスを押してください。', async (s) => { await s.ring(cell('在庫', '営業部')); await pause(1600)(s); await s.click(cell('在庫', '営業部'), { ms: 700 }); await s.settle(200) }],
      ['小さな画面が開くので、「参照」に印を付けます。', async (s) => { await s.look(dialog, 1.6); await s.click(op('参照'), { ms: 800 }) }],
      ['見るだけで足りるなら、更新は付けません。権限は、必要な分だけにするのが基本です。', async (s) => { await s.ring(op('更新')) }],
      ['広げ過ぎると、数字が変わったときに、誰が直したのかを追いにくくなります。', async (s) => { await s.trace([op('作成'), op('更新'), op('削除')], { ms: 700, stay: 500 }) }],
      ['「保存」を押すと、マスに文字が出ます。', async (s) => { await s.click(dialogButton('保存'), { ms: 700 }); await s.settle(400); await s.look(cell('在庫', '営業部'), 1.9); await s.ring(cell('在庫', '営業部')) }],
      ['下の機能一覧にも、「営業部が在庫を参照する」という1行が、自動で増えました。', async (s) => { await s.look(null); await s.ring(feature('営業部が在庫を参照する')) }],
      ['この一覧は、必要な機能の下書きになります。画面や帳票の抜けを探すときに役立ちます。', async (s) => { await s.scroll(c('main h1'), 400, 900); await s.trace([feature('購買部が発注を作成する'), feature('倉庫が入荷を作成する')], { ms: 800, stay: 500 }) }],
    ] },
    { title: '権限を点検する', video: [
      ['続いて、権限の点検です。', async (s) => { await s.scroll(c('main h1'), -800, 400) }],
      ['上の2番めのボタンを押すと、縦と横が入れ替わり、担当ごとに確かめられます。', async (s) => { await s.click(tab('ロール×CRUD権限'), { ms: 900 }); await s.settle(300) }],
      ['下には、気になる点が自動で出ます。', async (s) => { await s.ring(warnings) }],
      ['ここでは、「商品」を、誰も作成も更新もできないことが見つかりました。', async (s) => { await s.look(t('誰も作成/更新できません', { tag: 'main li' }), 1.6, { at: [0.3, 0.5] }); await s.ring(t('誰も作成/更新できません', { tag: 'main li' })) }],
      ['見る人だけがいて、作る人がいない。設計の抜けは、このような形で現れます。', async (s) => { await pause(500)(s); await s.trace([t('誰も作成/更新できません', { tag: 'main li' })], { ms: 900 }) }],
      ['新しい商品を、誰が登録するのか。この問いを、会議で決めていきます。', async (s) => { await s.look(null); await s.trace([c('main tbody tr:nth-child(2) td:nth-child(3)'), c('main tbody tr:nth-child(4) td:nth-child(3)')], { ms: 900, stay: 700 }) }],
      ['決まったら、商品のマスで「作成」に印を付けます。直すと、知らせも消えていきます。', async (s) => { await s.ring(c('main tbody tr:nth-child(2) td:nth-child(3)')) }],
      ['ほかにも、社外の人が書き換えられるときや、消せる担当が多いときに知らせます。', async (s) => { await s.ring(warnings) }],
      ['理由があって決めたことなら、知らせが残っていても構いません。気づくための仕組みです。', async (s) => { await s.trace([t('誰も作成/更新できません', { tag: 'main li' })], { ms: 900 }) }],
    ] },
    { title: '業務や状態ごとに見る', video: [
      ['残りの3つのボタンも、見ておきましょう。', async (s) => { await s.trace([tab('業務×CRUD'), tab('API×ロール'), tab('ステータス×ロール')], { ms: 500, stay: 250 }) }],
      ['「業務」の表は、どの業務が、どのデータを使うかを示します。', async (s) => { await s.click(tab('業務×CRUD'), { ms: 700 }); await s.settle(300); await s.ring(grid) }],
      ['たとえば、在庫の項目を変えるなら、在庫の行に印のある業務を見直します。', async (s) => { await s.look(c('main tbody tr:nth-child(1)'), 1.3, { at: [0.3, 1] }); await s.ring(c('main tbody tr:nth-child(1)')) }],
      ['この表は、見るだけです。データカタログの「CRUD追加」で業務フローを選ぶと、ここに入ります。', async (s) => { await s.look(null); await s.ring(t('データカタログ', { exact: true, tag: 'aside a, nav a' })) }],
      ['4番めの表は、システムどうしのデータの窓口を、誰に使わせるかを決める所です。', async (s) => { await s.click(tab('API×ロール'), { ms: 700 }); await s.settle(300) }],
      ['見本は空ですが、GitHubなどからプログラムの情報を取り込むと、窓口が並びます。', async (s) => { await s.ring(t('APIエンドポイントがまだありません')) }],
      ['「ステータス」は、下書きや承認済みといった、状態ごとの決まりです。', async (s) => { await s.click(tab('ステータス×ロール'), { ms: 700 }); await s.settle(400); await s.scroll(c('main h1'), 760, 700) }],
      ['見本の「発注」には、4つの状態が入っています。足すときは、右上の欄に書きます。', async (s) => { await s.ring(l('新ステータス', { nth: 3 })) }],
      ['承認済みの発注は、購買部でも、見るだけにします。マスを押して、参照を選びます。', async (s) => { await s.look(status(2, '購買部'), 1.6); await s.click(status(2, '購買部'), { ms: 700 }); await pause(500)(s); await s.click(c('main .absolute.z-30 label', { nth: 1 }), { ms: 600 }) }],
      ['承認した後に、中身が書き換わるのを防ぎやすくなります。', async (s) => { await s.click(c('main .absolute.z-30 button', { nth: 0 }), { ms: 500 }); await s.settle(100); await s.ring(status(2, '購買部')) }],
    ] },
    { title: 'つまずきやすい所と、コツ', video: [
      ['最後に、つまずきやすい所と、コツです。', async (s, ctx) => { await s.open(`${ctx.base}/crud-matrix`) }],
      ['5つの表は、キーボードの1から5を押しても切り替えられます。', async (s) => { await s.trace([tab('機能の洗い出し'), tab('ステータス×ロール')], { ms: 1100, stay: 500 }) }],
      ['行や列が足りないときは、データカタログで表を、ロールの画面で担当を足します。', async (s) => { await s.trace([c('main tbody tr:nth-child(6) td'), c('main thead th:nth-child(6)')], { ms: 1000, stay: 900 }) }],
      ['「このテーブルにはカラムがありません」と出たら、データカタログでファイルを読み込み、項目を足します。', async (s) => { await s.ring(t('データカタログ', { exact: true, tag: 'aside a, nav a' })) }],
      ['マスの中身を消すときは、同じマスを押して、印を外して保存します。', async (s) => { await s.click(cell('商品', '購買部'), { ms: 700 }); await s.settle(200); await s.look(dialog, 1.4); await s.trace([op('参照')], { ms: 600 }) }],
      ['コツは、作成から決めることです。誰が最初に作るかが決まると、残りも考えやすくなります。', async (s) => { await s.look(null); await s.press('Escape'); await s.settle(100); await s.trace([cell('発注', '購買部'), cell('入荷', '倉庫')], { ms: 900, stay: 700 }) }],
      ['CRUD表の説明は、以上です。中心になるデータを1つ選び、作成する担当から決めてみてください。', async (s) => { await s.ring(c('main tbody tr:nth-child(4)')) }],
    ] },
  ],
}
