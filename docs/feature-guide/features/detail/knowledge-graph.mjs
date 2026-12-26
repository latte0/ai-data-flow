import { c, go, l, pause, points, t } from '../dsl.mjs'

/** 画面を開き、一覧の中身が出るまで待つ（読み込みの途中で操作を始めない）。 */
const ready = (s) => s.find(c('main svg g text'), { timeout: 15000 })
const start = (path) => async (s, ctx) => { await go(path)(s, ctx); await ready(s); await s.settle(200) }

const node = (text) => t(text, { tag: 'main svg g' })
const chip = (text) => t(text, { exact: true, tag: 'main button' })
const panel = c('main div.w-80')
const section = (text) => t(text, { exact: true, tag: 'main div.w-80 div' })
const inPanel = (text, more) => t(text, { tag: 'main div.w-80 button', ...more })
const side = (text) => t(text, { exact: true, tag: 'aside a, aside button, nav a, nav button' })

const uses = points('ナレッジグラフを使う場面', ['途中から参加した人が、業務の全体をつかむ', '言葉が、どの資料に出てくるかを調べる', 'システムを変えるときに、関係する所を探す'])
const tips = points('気をつけること', ['図は下書き。実際の業務と比べる', '図が空なら、先に資料を取り込む', '間違いは「ナレッジ一覧編集」で直す'])

/** 撮影用の並び。四角の色は決めずに、種類ごとの色（上のボタンと同じ）にする。 */
const places = {
  転記ミス: [480, 0], EDI: [720, 0], 仕入先: [960, 0],
  '佐藤 美咲': [0, 145], 購買部: [240, 145], 発注業務: [480, 145], FAX: [960, 145],
  発注点: [480, 290], 有効在庫: [720, 290], 基幹システム: [960, 290],
  倉庫: [480, 436], 夜間連携: [720, 436], 未来ERP: [960, 436],
}
const snippets = {
  '発注業務マニュアル.pdf': '発注する前に、有効在庫が発注点を下回っているかを確かめる。',
  '在庫データ項目定義書.xlsx': '有効在庫は、実在庫から引当済み数を引いて求める。',
}

export default {
  purpose: '資料から取り出した言葉と、そのつながりを、1枚の図で見渡せます。図の読み方から、絞り込みと、元の資料の確かめ方まで説明します。',
  prepare: async (ctx) => {
    const path = `/projects/${ctx.id}/feature-sections/knowledge`
    const { rows } = await ctx.get(`${path}/export`)
    const documents = [...rows.knowledgeDocument].sort((a, b) => a.id.localeCompare(b.id))
    const target = rows.knowledgeNode.find((item) => item.label === '有効在庫')
    const quote = (mention) => snippets[documents.find((item) => item.id === mention.documentId)?.title]
    await ctx.post(`${path}/import`, {
      mode: 'replace',
      rows: {
        ...rows,
        knowledgeDocument: documents.map((item, index) => ({ ...item, mimeType: null, positionX: index * 240, positionY: 580 })),
        knowledgeNode: rows.knowledgeNode.map((item) => ({ ...item, color: null, positionX: places[item.label][0], positionY: places[item.label][1] })),
        knowledgeMention: rows.knowledgeMention.map((item) => (item.nodeId === target.id ? { ...item, snippet: quote(item) } : item)),
      },
    })
  },
  chapters: [
    {
      title: 'ナレッジグラフでできること',
      video: [
        ['ナレッジグラフの使い方を、くわしく説明します。', start('/knowledge/graph')],
        ['資料に出てくる言葉と、そのつながりを、1枚の図で見る画面です。', async (s) => { await s.trace([node('購買部'), node('発注業務'), node('有効在庫')], { ms: 400, stay: 400 }) }],
        ['AIが資料を読んで、人やシステム、用語を取り出し、線で結びます。', async (s) => { await s.trace([node('佐藤 美咲'), node('基幹システム'), node('有効在庫')], { ms: 500, stay: 500 }) }],
        ['これは、食品会社の発注業務の資料、5つから作った図です。', async (s) => { await s.point(node('発注業務'), { ms: 900 }); await s.ring(node('発注業務')) }],
        ['言葉を1つずつ足す必要はありません。資料を取り込むと、増えていきます。', async (s) => { await s.ring(side('ナレッジ取り込み')) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、途中から参加した人が、業務の全体をつかむときです。', uses(1)],
        ['2つめは、ある言葉が、どの資料に出てくるかを調べるときです。', uses(2)],
        ['3つめは、システムを変えるときに、関係する所を探す場合です。', uses(3)],
      ],
    },
    {
      title: '図の読み方',
      video: [
        ['では、図の読み方から見ていきましょう。', go('')],
        ['左のメニューの「ナレッジ」の中から、「ナレッジグラフ」を開きます。', async (s) => { await s.menu('ナレッジグラフ'); await ready(s) }],
        ['四角の1つ1つが、取り出した言葉です。画面では「ノード」と呼びます。', async (s) => { await s.look(node('購買部'), 1.7); await s.trace([node('購買部'), node('発注業務')], { ms: 400, stay: 600 }) }],
        ['左の帯の色は、種類を表します。上のボタンの色と、同じです。', async (s) => { await s.look(null); await s.trace([chip('人物'), chip('システム'), chip('組織'), chip('概念'), chip('用語')], { ms: 220, stay: 350 }) }],
        ['両端が丸いものは「タグ」です。話題を表す、短い言葉です。', async (s) => { await s.look(node('転記ミス'), 2); await s.ring(node('転記ミス')) }],
        ['名前の下の数字は、その言葉が出てきた資料の数です。', async (s) => { await s.look(node('購買部'), 2.2); await s.ring(node('購買部')) }],
        ['矢印の上の文字が、言葉どうしの関係です。', async (s) => { await s.trace([node('担当する')], { ms: 700 }); await s.ring(node('担当する')) }],
        ['ここは「購買部」が「発注業務」を「担当する」、と読みます。', async (s) => { await s.trace([node('購買部'), node('発注業務')], { ms: 600, stay: 700 }) }],
        ['その先をたどると、発注の判断に「発注点」を使うことも分かります。', async (s) => { await s.look(node('発注点'), 1.9, { at: [0.5, 0] }); await s.trace([node('発注業務'), node('発注点')], { ms: 500, stay: 600 }) }],
      ],
    },
    {
      title: '図を動かして見る',
      video: [
        ['次は、図の動かし方です。大きさと、見る場所を変えられます。', start('/knowledge/graph')],
        ['文字が小さいときは、右上の「拡大」を押します。', async (s) => { await s.ring(l('拡大')); await pause(900)(s); await s.click(l('拡大')); await pause(300)(s); await s.click(l('拡大')) }],
        ['何もない所をつかんで動かすと、見る場所が変わります。', async (s) => { await s.drag(node('購買部'), { by: [260, -50] }, { fromAt: [0.5, 2.6], ms: 1400 }) }],
        ['全体に戻すときは、右端の「全体表示」を押します。', async (s) => { await s.ring(l('全体表示')); await pause(900)(s); await s.click(l('全体表示')) }],
        ['四角も、つかんで動かせます。置いた場所は、自動で保存されます。', async (s) => { await s.drag(node('佐藤 美咲'), { by: [0, 145] }, { ms: 1600 }) }],
        ['同じ案件の人が開いたときも、この並びで見えます。', async (s) => { await s.ring(node('佐藤 美咲')) }],
        ['関係の近いものを寄せておくと、会議で説明しやすくなります。', async (s) => { await s.trace([node('発注点'), node('有効在庫'), node('基幹システム')], { ms: 500, stay: 400 }) }],
      ],
    },
    {
      title: '言葉を1つ選んで調べる',
      video: [
        ['気になる言葉は、押して、くわしく調べます。', start('/knowledge/graph')],
        ['「有効在庫」を押すと、右側に「詳細」が開きます。', async (s) => { await s.click(node('有効在庫'), { ms: 900 }); await s.settle(300) }],
        ['「説明」を読むと、いま自由に使える在庫の数だと分かります。', async (s) => { await s.look(panel, 1.7, { at: [0.5, 0.3] }); await s.ring(section('説明')) }],
        ['「出典文書」は、この言葉が出てきた資料です。', async (s) => { await s.ring(section('出典文書')); await pause(800)(s); await s.trace([inPanel('発注業務マニュアル'), inPanel('在庫データ項目定義書')], { ms: 450 }) }],
        ['元の文も短く出るので、どんな文脈で使われたかを確かめられます。', async (s) => { await s.ring(t('実在庫から引当済み数', { tag: 'main div.w-80 li p' })) }],
        ['資料の名前を押すと、その資料の要約に切り替わります。', async (s) => { await s.click(inPanel('在庫データ項目定義書'), { ms: 800 }); await s.settle(300); await s.ring(section('要約')) }],
        ['AIは読み違えることもあります。大事な言葉は、出典まで見てください。', async (s) => { await s.trace([section('要約'), section('原本')], { ms: 900, stay: 700 }) }],
        ['もう一度「有効在庫」を開くと、下に「関連ノード」があります。', async (s) => { await s.look(null); await s.click(node('有効在庫'), { ms: 500 }); await s.settle(200); await s.look(panel, 1.3); await s.ring(section('関連ノード')) }],
        ['名前の横の矢印は、関係の向きです。左向きは、相手から届く関係です。', async (s) => { await s.trace([inPanel('発注点'), inPanel('倉庫')], { ms: 700, stay: 700 }) }],
        ['「基幹システム」を押すと、つながった言葉へ、そのまま移れます。', async (s) => { await s.click(inPanel('基幹システム'), { ms: 900 }); await s.settle(200); await s.point(section('説明')) }],
        ['見終わったら、右上の「閉じる」を押すと、図だけに戻ります。', async (s) => { await s.look(null); await s.ring(l('閉じる')); await pause(1200)(s); await s.click(l('閉じる')); await s.ring(null) }],
      ],
    },
    {
      title: '絞り込む、探す',
      video: [
        ['言葉が増えてきたら、絞り込んで見ます。', start('/knowledge/graph')],
        ['上のボタンを押すと、その種類が隠れ、もう一度押すと戻ります。', async (s) => { await s.click(chip('組織'), { ms: 900 }); await pause(1500)(s); await s.click(chip('組織'), { ms: 200 }) }],
        ['「実体」は、人やシステム、用語などを、まとめて呼ぶ言い方です。', async (s) => { await s.look(chip('実体'), 1.8); await s.ring(chip('実体')) }],
        ['話題の言葉が多くて見づらいときは、「タグ」を押して隠します。', async (s) => { await s.look(null); await s.click(chip('タグ'), { ms: 400 }); await pause(1600)(s); await s.click(chip('タグ'), { ms: 100 }) }],
        ['「文書」を押すと、はじめは隠れている資料も、図に並びます。', async (s) => { await s.click(chip('文書'), { ms: 300 }); await s.click(l('全体表示'), { ms: 400 }) }],
        ['資料と言葉の間に、線は出ません。どの資料かは「詳細」で確かめます。', async (s) => { await s.trace([node('購買部ヒアリング'), node('在庫データ項目'), node('仕入先EDI')], { ms: 400, stay: 500 }) }],
        ['言葉で探すときは、左の欄に入れます。ここでは「発注」です。', async (s) => { await s.click(chip('文書'), { ms: 500 }); await s.fill(l('ラベル検索'), '発注', 250); await s.settle(300) }],
        ['名前に「発注」が入った四角だけが、濃く残ります。', async (s) => { await s.trace([node('発注業務'), node('発注点')], { ms: 400, stay: 600 }) }],
        ['探すのは名前だけです。見つからないときは、短い言葉に変えてみてください。', async (s) => { await s.look(t('ノード 2 件', { tag: 'main span' }), 1.7); await s.ring(t('ノード 2 件', { tag: 'main span' })) }],
      ],
    },
    {
      title: '会議の準備に使う',
      video: [
        ['ここで、使い方の例を1つ紹介します。会議の準備をする場面です。', start('/knowledge/graph')],
        ['「基幹システム」を替える相談なので、その四角を押します。', async (s) => { await s.click(node('基幹システム'), { ms: 1000 }); await s.settle(200) }],
        ['「関連ノード」に、「有効在庫」を「保持する」、とあります。', async (s) => { await s.look(panel, 1.7, { at: [0.5, 0.3] }); await s.ring(inPanel('有効在庫')) }],
        ['つまり、替えるときは、在庫の数をどこから取るかも決め直します。', async (s) => { await s.look(null); await s.click(l('閉じる'), { ms: 350 }); await s.ring(node('有効在庫')) }],
        ['「有効在庫」には、「倉庫」と「発注点」もつながっています。', async (s) => { await s.look(node('有効在庫'), 1.6); await s.trace([node('倉庫'), node('発注点')], { ms: 400, stay: 600 }) }],
        ['倉庫の担当と、発注点を決めている人にも、話を聞くことにします。', async (s) => { await s.ring(node('倉庫')); await pause(1900)(s); await s.ring(node('発注点')) }],
        ['このように線をたどると、声をかける相手の漏れに気づきやすくなります。', async (s) => { await s.look(null); await s.trace([node('倉庫'), node('有効在庫'), node('発注点'), node('発注業務')], { ms: 300, stay: 300 }) }],
        ['話を聞いて、図の関係が違うと分かったら、後で直しておきます。', async (s) => { await s.ring(node('実地で確かめる')) }],
      ],
    },
    {
      title: '気をつけること',
      video: [
        ['最後に、気をつけることを3つ紹介します。', start('/knowledge/graph')],
        ['1つめ。図は、資料から作った下書きです。実際の業務と比べてください。', async (s) => { await tips(0)(s); await tips(1)(s) }],
        ['2つめ。図が空のときは、先に「ナレッジ取り込み」で資料を入れます。', async (s) => { await tips(2)(s); await pause(2600)(s); await s.hideBoard(); await s.ring(side('ナレッジ取り込み')) }],
        ['3つめ。名前や関係の間違いは、「ナレッジ一覧編集」の表で直します。', async (s) => { await tips(3)(s); await pause(2600)(s); await s.hideBoard(); await s.ring(c('aside a[href$="/knowledge/list"], nav a[href$="/knowledge/list"]')) }],
        ['直したあとは、右上の「更新」を押すと、新しい内容で描き直します。', async (s) => { await s.click(t('更新', { exact: true, tag: 'main button' }), { ms: 1000 }); await s.settle(300) }],
        ['ナレッジグラフの説明は、以上です。気になる言葉を1つ押してみてください。', async (s) => { await s.ring(node('有効在庫')) }],
      ],
    },
  ],
}
