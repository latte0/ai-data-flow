import { c, dialog, dialogButton, l, pause, points, t } from '../dsl.mjs'

const rows = ['原材料メーカー', '包装資材', '物流資材', '地元の農家']
const columns = ['EDI', 'FAX', '電話', 'メール']
const at = (row, column) => `main tbody tr:nth-child(${rows.indexOf(row) + 1}) td:nth-of-type(${columns.indexOf(column) + 1})`
/** 表のマス。縦が仕入先の種類、横が発注の方法。 */
const cell = (row, column) => c(at(row, column))
/** マスの右上にある、対象から外す印。 */
const off = (row, column) => c(`${at(row, column)} button.absolute`)
const tool = (text) => t(text, { tag: 'main button' })
const audit = c('main .flex-wrap.rounded-lg:last-child')
const grid = c('main table')
/** 縦（0）と横（1）の項目を決める囲み。 */
const axis = (nth) => c('main .grid > div', { nth })
const add = (nth) => t('項目を追加', { tag: 'main button', nth })

const uses = points('俯瞰思考を使う場面', ['ヒアリングの前に、聞き漏れを防ぐ', '対応する範囲と、しない範囲を分ける', '例外の組み合わせを洗い出す'])

/** 拡大中に画面の外の要素を探しても、字幕ごと横にずれないようにする。 */
const steady = (s) => s.page.addStyleTag({ content: 'html{overflow:hidden}body{position:fixed;overflow:clip}' })

/** 項目を足して、名前を書く。 */
async function item(s, nth, name) {
  await s.click(add(nth), { ms: 450, after: 200 })
  await s.click(c(`main .grid > div:nth-child(${nth + 1}) .space-y-1 > div:last-child input`), { ms: 300, after: 100 })
  await s.type(name, 45)
}

export default {
  purpose: '縦と横の2つの分け方で表を作り、検討の抜けを見つけます。表の読み方から、マスの埋め方、新しい表の作り方まで説明します。',
  chapters: [
    { title: '俯瞰思考でできること', video: [
      ['俯瞰思考の使い方を、くわしく説明します。', async (s, ctx) => { await steady(s); await s.open(`${ctx.base}/overview-matrix`) }],
      ['俯瞰とは、高い所から全体を見渡すことです。', async (s) => { await s.ring(t('俯瞰思考', { exact: true, tag: 'main h1' })) }],
      ['この画面では、縦と横の分け方で表を作り、まだ考えていない組み合わせを見つけます。', async (s) => { await s.click(t('仕入先の種類', { tag: 'main a' }), { ms: 800 }); await s.settle(400); await s.ring(grid) }],
      ['使う場面は、大きく3つあります。', uses(0)],
      ['1つめは、ヒアリングの前に、聞き漏れを防ぐときです。', uses(1)],
      ['2つめは、対応する範囲と、しない範囲を分けるときです。', uses(2)],
      ['3つめは、例外の組み合わせを洗い出すときです。', uses(3)],
    ] },
    { title: '表の読み方', video: [
      ['見本は、仕入先の種類と、発注の方法を組み合わせた表です。', null],
      ['縦に仕入先の種類、横に発注の方法が並びます。', async (s) => { await s.look(grid, 1.7, { at: [0.35, 0.5] }); await s.trace([c('main tbody tr:nth-child(1) th'), c('main tbody tr:nth-child(4) th'), c('main thead th:nth-child(2)'), c('main thead th:nth-child(5)')], { ms: 550, stay: 250 }) }],
      ['丸のマスは、今使っている組み合わせ。はてなのマスは、まだ確かめていない所です。', async (s) => { await s.ring(cell('原材料メーカー', 'FAX')); await pause(2300)(s); await s.ring(cell('包装資材', 'FAX')) }],
      ['このマスなら、「包装資材の会社に、ファックスで送ることはあるか」が、聞くべき質問になります。', async (s) => { await pause(700)(s); await s.point(cell('包装資材', 'FAX'), { ms: 900 }) }],
      ['下には、残りの数が出ます。今は、16マスのうち9つが未定です。', async (s) => { await s.look(audit, 1.7, { at: [0.2, 0.2] }); await s.ring(t('未定', { tag: 'main .text-amber-700' })) }],
    ] },
    { title: 'マスを埋める', video: [
      ['では、聞き取った内容で、マスを埋めてみます。', async (s, ctx) => { await s.open(ctx.base) }],
      ['左のメニューから「俯瞰思考」を開き、表の名前を押します。', async (s) => { await s.menu('俯瞰思考'); await s.find(t('仕入先の種類', { tag: 'main a' }), { timeout: 15000 }); await s.click(t('仕入先の種類', { tag: 'main a' }), { ms: 700 }); await s.settle(300) }],
      ['マスを押すと、文字を書けます。丸だけでなく、「急ぎのときだけ」のような条件も残せます。', async (s) => { await s.look(grid, 1.7, { at: [0.6, 0.5] }); await s.click(cell('原材料メーカー', '電話'), { ms: 700 }); await s.type('急ぎのときだけ', 110) }],
      ['ありえない組み合わせは、右上の印を押して、対象から外します。', async (s) => { await s.press('Tab'); await s.look(grid, 1.7, { at: [0.3, 0.7] }); await s.click(off('地元の農家', 'EDI'), { ms: 900 }) }],
      ['理由も書いておきます。後で、同じ話をくり返さないためです。', async (s) => { await s.fill(l('非該当の理由'), '専用の端末が無い', 90) }],
      ['見出しの横にある同じ印を使うと、行や列を、まとめて外せます。', async (s) => { await s.ring(l('この行を一括で', { nth: 2 })) }],
      ['上の「記号」に切り替えると、マスを押すたびに、丸や三角が順に入ります。', async (s) => { await s.look(null); await s.ring(tool('記号')) }],
      ['切り替えると、書いた文字は見えなくなります。埋め始める前に、選んでおきましょう。', async (s) => { await s.trace([tool('自由記述'), tool('記号')], { ms: 700, stay: 600 }) }],
      ['終わったら「保存」を押します。押さずに画面を離れると、書いた内容は残りません。', async (s) => { await s.look(null); await s.ring(tool('保存（未保存の変更）')); await pause(1200)(s); await s.ring(null); await s.click(tool('保存（未保存の変更）'), { ms: 700 }); await s.settle(200) }],
    ] },
    { title: '新しい表を作る', video: [
      ['次は、新しい表を作ります。', async (s, ctx) => { await s.open(`${ctx.base}/overview-matrix`) }],
      ['「新規作成」を押して、名前と、何の抜けを防ぎたいのかを書きます。', async (s) => { await s.click(tool('新規作成'), { ms: 600 }); await s.settle(100); await s.look(dialog, 1.4); await s.fill(l('例: 機能'), '発注の場面と担当', 70); await s.fill(l('この俯瞰で何の抜け漏れ'), '担当が決まっていない場面を無くす', 45) }],
      ['「作成」を押すと、空の表が開きます。', async (s) => { await s.click(dialogButton('作成'), { ms: 700 }); await s.settle(300); await s.look(null) }],
      ['縦の項目は「項目を追加」で足します。「通常の発注」と「急ぎの発注」です。', async (s) => { await s.look(axis(0), 1.6, { at: [0.8, 0.7] }); await item(s, 0, '通常の発注'); await item(s, 0, '急ぎの発注') }],
      ['横には「購買部」と「倉庫」を足します。', async (s) => { await item(s, 1, '購買部'); await item(s, 1, '倉庫') }],
      ['マスが並びました。急ぎの発注を倉庫が出すこともあるのか、と気づけます。', async (s) => { await s.look(null); await s.ring(c('main tbody tr:nth-child(2) td:nth-of-type(2)')) }],
      ['3つめの分け方も足せますが、マスの数が増えます。まずは2つで始めてください。', async (s) => { await s.ring(tool('軸を追加（列）')) }],
    ] },
    { title: 'つまずきやすい所と、コツ', video: [
      ['最後に、つまずきやすい所と、コツです。', async (s) => { await s.look(null) }],
      ['項目を消すと、その行や列に書いた内容も消えます。保存の前に確かめてください。', async (s) => { await s.look(axis(0), 1.6, { at: [0.8, 0.5] }); await s.ring(l('削除', { nth: 0 })) }],
      ['コツは、重ならないように分けることです。種類と大きさを混ぜると、置き場所に迷います。', async (s) => { await s.look(null); await s.ring(axis(0)) }],
      ['俯瞰思考の説明は、以上です。次の打ち合わせの前に、小さな表を1つ作ってみてください。', async (s) => { await s.ring(grid) }],
    ] },
  ],
}
