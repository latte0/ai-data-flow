import { button, c, dialog, dialogButton, l, pause, points, ring, t } from '../dsl.mjs'

const show = (text) => t(text, { exact: true, tag: 'main button' })
/** 列の見出し。長い名前は途中で省かれて見えるが、文字は全部入っている。 */
const column = (text) => t(text, { nth: 0, tag: 'main [title="クリックして改名"]' })
const rename = c('main button[title="改名"]', { nth: 0 })
const card = (text) => t(text, { nth: 0 })
const chip = (text) => t(text, { nth: 0, tag: 'main span' })
const board = (s, ctx) => s.open(`${ctx.base}/roadmap`)

const uses = points('ロードマップを使う場面', ['何から始めるかを、関係者と決める', '進める計画を、1枚で説明する', '計画と、もとの課題のつながりを確かめる'])

export default {
  purpose: '打ち手や課題を、進める時期ごとの列に並べます。読み方から、並べ替え、列の作り方まで説明します。',
  chapters: [
    {
      title: 'ロードマップでできること',
      video: [
        ['ロードマップの使い方を、くわしく説明します。', async (s, ctx) => { await s.open(ctx.base) }],
        ['左のメニューから「ロードマップ」を開きます。', async (s) => { await s.menu('ロードマップ') }],
        ['ロードマップは、いつ、何に取り組むかを並べた計画表です。', async (s) => { await s.trace([column('3ヶ月以内'), column('1年以内'), column('3年以内')], { ms: 600, stay: 300 }) }],
        ['やりたいことが多いと、全部を同時に始めて、どれも進まなくなりがちです。', async (s) => { await s.trace([card('在庫データ連携IF'), card('発注データとの自動マッチング'), card('ハンディ検品')], { ms: 700, stay: 500 }) }],
        ['時期ごとの列に分けると、今やることが、はっきりします。', async (s) => { await s.ring(column('3ヶ月以内')) }],
        ['この先の計画を、1枚の画面で見渡せるので、打ち合わせにも向いています。', async (s) => { await s.trace([column('1年以内'), column('3年以内')], { ms: 800, stay: 700 }) }],
        ['使う場面は、何から始めるかを、関係者と決めるときです。', async (s) => { await uses(0)(s); await uses(1)(s) }],
        ['進める計画を、1枚で説明したいときにも使えます。', uses(2)],
        ['計画が、どの課題から来たのかも、確かめられます。', uses(3)],
      ],
    },
    {
      title: '列とカードの読み方',
      video: [
        ['画面の読み方を見ていきましょう。', board],
        ['縦の列が、進める時期です。左から、近い順に並んでいます。', async (s) => { await s.trace([column('3ヶ月以内'), column('3年以内')], { ms: 900, stay: 600 }) }],
        ['1枚のカードが、1つの打ち手です。', async (s) => { await s.look(card('ハンディ検品と循環棚卸'), 1.7); await s.ring(card('ハンディ検品と循環棚卸')) }],
        ['上の薄い文字が、その打ち手で目指す、あるべき姿です。', ring(card('入出荷をリアルタイム記帳'))],
        ['下には、効果、費用、元を取るまでの期間が出ています。', async (s) => { await s.ring(chip('コスト: 中')); await pause(1500)(s); await s.ring(chip('回収: 24')) }],
        ['いちばん下の印で、どの業務の打ち手かが分かります。', ring(t('在庫', { exact: true, nth: 0, tag: 'main span' }))],
        ['いちばん左の列には、費用が低く、早く終わるものを置くのがおすすめです。', async (s) => { await s.look(chip('コスト: 低'), 1.6); await s.ring(chip('コスト: 低')) }],
        ['早い時期に結果が見えると、次の打ち手にも、協力してもらいやすくなります。', async (s) => { await s.look(null); await s.trace([column('3ヶ月以内'), column('1年以内')], { ms: 800, stay: 700 }) }],
        ['この内容は、「TOBE管理」の、段階の表と同じものです。', ring(t('TOBE管理へ', { tag: 'main a' }))],
      ],
    },
    {
      title: '時期を決めて動かす',
      video: [
        ['時期を変えるときは、カードを動かします。', board],
        ['例では、検収の自動照合を、1年以内の列に置いています。', async (s) => { await s.look(card('発注データとの自動マッチング'), 1.4); await s.ring(card('発注データとの自動マッチング')) }],
        ['入荷予定のデータがそろうのは、まだ先だと分かったとします。', async (s) => { await s.ring(card('入荷予定データとの自動照合')) }],
        ['カードをつかんで、「3年以内」の列まで運び、放します。', async (s) => { await s.look(null); await s.drag(card('発注データとの自動マッチング'), card('ハンディ検品と循環棚卸'), { ms: 900 }); await s.settle(200) }],
        ['動かした結果は、自動で保存されます。', async (s) => { await s.ring(card('発注データとの自動マッチング')) }],
        ['「TOBE管理」の表でも、時期が書き換わっています。', async (s, ctx) => { await s.open(`${ctx.base}/tobe`); await s.scroll(t('あるべき姿・打ち手', { nth: 0, tag: 'main h2' }), 1400, 500); await s.settle(200); await s.ring(t('入荷予定データとの自動照合', { nth: 0, tag: 'main tr' })) }],
        ['先に済ませる仕事があるものは、その仕事より、後の列に置きましょう。', async (s, ctx) => { await board(s, ctx); await s.trace([column('3ヶ月以内'), column('3年以内')], { ms: 800, stay: 600 }) }],
        ['同じ列の中の、上下の順番は、保存されません。順番も決めたいときは、列を分けます。', async (s, ctx) => { await board(s, ctx); await s.trace([card('ハンディ検品と循環棚卸'), card('発注データとの自動マッチング')], { ms: 700, stay: 500 }) }],
      ],
    },
    {
      title: '打ち手を追加する',
      video: [
        ['新しい打ち手も、この画面から足せます。', board],
        ['「打ち手を追加」を押します。', async (s) => { await s.click(t('打ち手を追加', { nth: 0, tag: 'main button' })); await s.settle(200); await s.look(dialog, 1.35) }],
        ['1つめの欄で、目指す姿を選んでおくと、目的とのつながりが残ります。', async (s) => { await s.choose(c('[role="dialog"] select'), 'ハンディ検品'); await s.settle(100) }],
        ['下の欄には、具体的にすることを書きます。', async (s) => { await s.fill(l('例: 受注入力のRPA化'), '毎週10品目ずつ、在庫を数え直す', 100) }],
        ['「追加」を押すと、カードは「未分類」の列に入ります。', async (s) => { await s.look(null); await s.click(dialogButton('追加'), { ms: 700 }); await s.settle(400); await s.scroll(card('ハンディ検品と循環棚卸'), 0, 60); await s.ring(card('毎週10品目')) }],
        ['思いついた打ち手は、まず書いておくと、忘れずに済みます。', async (s) => { await s.point(card('毎週10品目')) }],
        ['時期が決まっていないものは、ここに置いたままでかまいません。', async (s) => { await s.trace([card('毎週10品目')], { ms: 700, stay: 1000 }) }],
        ['書いた内容を後で直すときは、「TOBE管理」の、段階の表を開いてください。', ring(t('TOBE管理へ', { tag: 'main a' }))],
        ['決まったら、つかんで、時期の列へ移します。', async (s) => { await s.drag(card('毎週10品目'), t('未来ERP導入', { nth: 1 }), { ms: 900 }); await s.settle(200) }],
      ],
    },
    {
      title: '列を作り変える',
      video: [
        ['列は、自分たちの計画に合わせて変えられます。', board],
        ['鉛筆の印を押すと、列の名前を書き換えられます。', async (s) => { await s.look(rename, 1.5, { at: [0.5, 3] }); await s.click(rename, { ms: 800 }) }],
        ['決算の時期に合わせて「今年度の上期」のようにしても、分かりやすくなります。', async (s) => { await s.fill(c('main input:not([type])', { nth: 0 }), '今年度の上期', 110); await pause(400)(s); await s.press('Enter'); await s.settle(300) }],
        ['「3ヶ月以内」のままだと、いつから数えて3か月かが、あいまいになりやすいからです。', async (s) => { await s.ring(t('今年度の上期', { nth: 0 })) }],
        ['矢印を押すと、列の順番が入れ替わります。', async (s) => { await s.ring(l('右へ移動')); await s.point(l('右へ移動')) }],
        ['「フェーズ追加」で、新しい列も作れます。', async (s) => { await s.look(null); await s.ring(button('フェーズ追加')); await s.point(button('フェーズ追加')) }],
        ['列が多いと見渡しにくいので、5つくらいまでに収めるのがおすすめです。', async (s) => { await s.trace([column('今年度の上期'), column('3年以内')], { ms: 800, stay: 700 }) }],
        ['ごみ箱で列を消すと、中のカードは「未分類」へ移ります。カードは消えません。', async (s) => { await s.look(l('フェーズを削除'), 1.5, { at: [0.5, 3] }); await s.ring(l('フェーズを削除')); await s.point(l('フェーズを削除')) }],
      ],
    },
    {
      title: '課題と合わせて見る',
      video: [
        ['計画が、もとの課題とずれていないかを確かめます。', board],
        ['カードの「GAP」の印を押すと、同じ業務の課題が出ます。', async (s) => { await s.click(card('GAP 5件'), { ms: 800 }); await s.settle(300); await s.look(card('在庫データ連携IF'), 1.4, { at: [0.5, 5] }) }],
        ['上の「表示」を「GAP」に変えると、課題のほうを、列に並べられます。', async (s) => { await s.look(null); await s.click(show('GAP'), { ms: 800 }); await s.settle(400) }],
        ['1つの列の中では、優先度の高い課題が、上に並びます。', async (s) => { await s.ring(column('1年以内')) }],
        ['優先度の高い課題が、遅い時期の列に入っていないかを見ます。', async (s) => { await s.trace([column('今年度の上期'), column('3年以内')], { ms: 900, stay: 700 }) }],
        ['課題のカードには、期日や目標も書けます。', async (s) => { await s.look(l('期日/目標'), 1.5); await s.fill(l('期日/目標'), '9月末までに、転記をなくす', 90) }],
        ['「両方」にすると、打ち手と課題が、同じ列に並びます。', async (s) => { await s.look(null); await s.click(show('両方'), { ms: 800 }); await s.settle(400) }],
        ['「領域ごとにグループ表示」を押すと、列の中が、業務ごとにまとまります。', async (s) => { await s.click(t('領域ごとにグループ表示', { tag: 'main label' }), { ms: 800 }); await s.settle(300) }],
        ['カードが多いときは、「領域」で、業務を絞って見てください。', async (s) => { await s.ring(t('領域: すべて', { nth: 0, tag: 'main button' })); await s.point(t('領域: すべて', { nth: 0, tag: 'main button' })) }],
      ],
    },
    {
      title: 'うまく使うコツ',
      video: [
        ['うまく使うコツを、2つ紹介します。', async (s, ctx) => { await board(s, ctx); if (await s.has(show('TOBE打ち手'), 1500)) await s.click(show('TOBE打ち手'), { ms: 200 }) }],
        ['1つめ。近い時期の列には、詰め込みすぎないようにします。', async (s) => { await s.ring(t('今年度の上期', { nth: 0 })) }],
        ['担当の人の手が足りるかも、合わせて考えてください。', async (s) => { await s.trace([card('在庫データ連携IF')], { ms: 800, stay: 800 }) }],
        ['効果の大きさだけで決めず、現場が困っている順も、合わせて考えます。', async (s) => { await s.trace([chip('コスト: 低'), chip('コスト: 中')], { ms: 800, stay: 700 }) }],
        ['2つめ。計画は、月に1度は見直します。', async (s) => { await s.ring(column('1年以内')) }],
        ['状況が変わったら、カードを動かして、今の計画に合わせましょう。', async (s) => { await s.trace([column('1年以内'), column('3年以内')], { ms: 900, stay: 700 }) }],
        ['ロードマップの説明は、以上です。', async (s) => { await s.trace([t('ロードマップ', { exact: true, tag: 'main h1' })], { ms: 700, stay: 400 }) }],
        ['まずは、3か月以内にできることを、1つ選んでみてください。', async (s) => { await s.ring(t('今年度の上期', { nth: 0 })) }],
      ],
    },
  ],
}
