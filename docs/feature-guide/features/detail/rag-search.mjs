import { c, dialogButton, go, l, pause, points, ring, t } from '../dsl.mjs'

/** 検索の画面を開き、結果が出るまで待つ。word があれば、扉の裏で先に入れておく。 */
const ready = (s) => s.find(c('main article'), { timeout: 15000 })
const box = l('プロジェクトナレッジを検索')
const start = (word) => async (s, ctx) => { await go('/rag')(s, ctx); await ready(s); if (word) { await s.click(box, { ms: 120, after: 100 }); await s.type(word, 40) } await s.settle(200) }
const kind = (text) => t(text, { exact: true, tag: 'main nav button' })
/** 上から nth 件目の結果。 */
const card = (nth, inner = '') => c(`main article:nth-of-type(${nth}) ${inner}`)
const side = (text) => t(text, { exact: true, tag: 'aside a, aside button, nav a, nav button' })
/** 移った先の「リソース履歴」にある、録画の記録。 */
const record = t('第4回の録画', { nth: 0 })
const count = c('main header strong', { nth: 0 })

const uses = points('ナレッジ横断検索を使う場面', ['前に、誰が何と言ったかを確かめる', 'ある言葉の情報を、一度に集める', '提案や説明の、根拠になる資料を探す'])
const tips = points('うまく探すコツ', ['言葉は1つずつ、短く入れる', '見つからないときは、別の言い方に変える', '用語の意味は、「用語集」で探す'])

export default {
  purpose: '案件にためた資料や会話を、1か所からまとめて探します。結果の読み方と、元の画面での確かめ方、探すコツを説明します。',
  chapters: [
    {
      title: 'ナレッジ横断検索でできること',
      video: [
        ['ナレッジ横断検索の使い方を、くわしく説明します。', start()],
        ['この案件にためた資料や会話を、1か所からまとめて探す画面です。', async (s) => { await s.trace([card(1, 'h2'), card(3, 'h2')], { ms: 500, stay: 700 }) }],
        ['資料はフォルダ、相談はチャットと、情報は分かれてたまりがちです。', async (s) => { await s.trace([kind('ナレッジ'), kind('チャット'), kind('リソース')], { ms: 350, stay: 500 }) }],
        ['どこで見たかを忘れても、言葉を覚えていれば探せます。', ring(box)],
        ['出てくるのは、この案件の情報だけです。ほかの案件のものは混ざりません。', ring(t('発注業務DX', { tag: 'aside *, nav *' }))],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、前に、誰が何と言ったかを確かめるときです。', uses(1)],
        ['2つめは、ある言葉の情報を、一度に集めたいときです。', uses(2)],
        ['3つめは、提案や説明の、根拠になる資料を探す場合です。', uses(3)],
      ],
    },
    {
      title: '言葉で探す',
      video: [
        ['まず、言葉で探してみます。', go('')],
        ['左のメニューの「ナレッジ」にある、「RAG索引」を開きます。', async (s) => { await s.menu('RAG索引'); await ready(s) }],
        ['「RAG」は、AIが探しやすいように、内容を短くまとめたものです。', ring(kind('RAG'))],
        ['上の欄に「転記」と入れます。在庫の写し間違いの話を集めるためです。', async (s) => { await s.fill(box, '転記', 350); await s.settle(300) }],
        ['押すボタンはありません。入れると、すぐに探し始めます。', async (s) => { await s.trace([card(1, 'h2'), card(2, 'h2')], { ms: 500, stay: 600 }) }],
        ['右上に、見つかった件数が出ます。4件ありました。', async (s) => { await s.look(count, 1.8); await s.ring(count) }],
        ['資料から取り出した言葉や、チャットの会話が、並んで出ています。', async (s) => { await s.look(null); await s.trace([card(1, 'h2'), card(3, 'h2')], { ms: 500, stay: 600 }) }],
        ['会話には、小麦粉の在庫が台帳とずれていた、と書かれています。', async (s) => { await s.look(card(4, 'p'), 1.5, { at: [0.35, 0.5] }); await s.ring(card(4, 'p')) }],
        ['写し間違いが、在庫のずれにつながった例だと分かります。', async (s) => { await s.point(card(4, 'p'), { dx: 0.3, ms: 900 }) }],
      ],
    },
    {
      title: '結果の読み方',
      video: [
        ['次は、結果の読み方です。1件ずつ、同じ形で並びます。', start('転記')],
        ['左上の小さな印は、情報の種類です。', async (s) => { await s.look(card(1, 'h2'), 1.6); await s.ring(card(1, '> div:first-child > :first-child')) }],
        ['「ナレッジノード」は、AIが資料から取り出した言葉です。', async (s) => { await s.ring(card(1, 'h2')) }],
        ['「ナレッジ文書」は、取り込んだ資料です。要約が下に出ます。', async (s) => { await s.trace([card(2, '> div:first-child > :first-child'), card(2, 'p')], { ms: 400, stay: 600 }) }],
        ['チャットの結果は、話した場所の名前が、題名に出ます。', async (s) => { await s.look(card(3, 'h2'), 1.6); await s.ring(card(3, 'h2')) }],
        ['日付も見てください。古い話は、今と違うことがあります。', async (s) => { await s.ring(card(3, 'time')) }],
        ['右の数字は、入れた言葉に、どれだけ合っているかの目安です。', async (s) => { await s.look(null); await s.ring(card(1, 'span.ml-auto')) }],
        ['題名に言葉が入っているものほど、上に並びます。', async (s) => { await s.trace([card(1, 'h2'), card(1, 'span.ml-auto')], { ms: 400, stay: 600 }) }],
        ['数字が同じときは、新しいものが先に出ます。', async (s) => { await s.trace([card(2, 'time'), card(3, 'time')], { ms: 400, stay: 600 }) }],
      ],
    },
    {
      title: '種類で絞る',
      video: [
        ['続いて、種類で絞ります。「仕入先」で探した結果を使います。', start('仕入先')],
        ['「リソース」を押すと、届いたファイルや、会議の録画だけになります。', async (s) => { await s.click(kind('リソース'), { ms: 700 }); await s.settle(300) }],
        ['「ナレッジ」は、取り込んだ資料と、そこから取り出した言葉です。', async (s) => { await s.click(kind('ナレッジ'), { ms: 700 }); await s.settle(300) }],
        ['「チャット」は0件でした。この言葉が出た会話は、まだ無いと分かります。', async (s) => { await s.click(kind('チャット'), { ms: 700 }); await s.settle(300) }],
        ['はじめは「すべて」で広く探し、多すぎたら絞ると、見落としが減ります。', async (s) => { await s.click(kind('すべて'), { ms: 700 }); await s.settle(300) }],
        ['左の「機能」と「粒度」は、「RAG」の結果を細かく絞る欄です。', async (s) => { await s.trace([c('main aside [role=combobox]', { nth: 0 }), c('main aside [role=combobox]', { nth: 1 })], { ms: 350, stay: 400 }) }],
        ['最初からやり直すときは、「条件をリセット」を押します。', async (s) => { const reset = t('条件をリセット', { tag: 'main aside button' }); await s.ring(reset); await pause(1200)(s); await s.ring(null); await s.click(reset, { ms: 400 }); await s.settle(300) }],
      ],
    },
    {
      title: '元の画面で確かめる',
      video: [
        ['見つけたら、元の画面で確かめます。「在庫連携」で探しました。', start('在庫連携')],
        ['「元ページ」を押すと、その情報がある画面へ移ります。', async (s) => { const link = card(2, 'a'); await s.ring(link); await pause(1100)(s); await s.ring(null); await s.click(link, { ms: 400 }); await s.find(record, { timeout: 15000 }) }],
        ['録画の記録なので、「リソース履歴」が開きました。', async (s) => { await s.ring(c('main h1')) }],
        ['会話なら「チャット履歴」が、資料なら「文書を読む」の画面で、全文が開きます。', async (s) => { await s.ring(side('チャット履歴')); await pause(1900)(s); await s.ring(c('aside a[href$="/knowledge/documents"], nav a[href$="/knowledge/documents"]')) }],
        ['履歴の画面は、一覧が開きます。見たいものは、題名で探してください。', async (s) => { await s.ring(record) }],
        ['短い文だけで決めず、元の資料も読むと、思い違いに気づきやすくなります。', async (s) => { await s.point(t('在庫連携は夜間', { nth: 0 }), { ms: 900 }) }],
        ['提案に使うときは、資料の名前と日付も、一緒に控えておきます。', async (s) => { await s.ring(record) }],
      ],
    },
    {
      title: '業務フローなども探せるようにする',
      video: [
        ['業務フローや課題の画面は、そのままでは、この検索に出ません。', go('/flows')],
        ['探せるようにするには、右下の「RAG用の概要を作る」を使います。', ring(t('RAG用の概要を作る'))],
        ['押すと、使うAIの種類を選ぶ画面が開きます。', async (s) => { await s.click(t('RAG用の概要を作る'), { ms: 500 }); await s.settle(200); await s.click(c('[role=dialog] h2'), { ms: 300 }) }],
        ['右下のボタンを押すと、AIが、全体と項目ごとの説明を作ります。', async (s) => { await s.ring(t('概要を', { tag: '[role="dialog"] button' })) }],
        ['料金がかかるので、内容が固まってから作ると、無駄が減ります。', async (s) => { await s.ring(c('[role=dialog] [role=combobox]')) }],
        ['中身を直したら、概要も作り直します。前の説明が残ってしまうためです。', async (s) => { await s.click(dialogButton('閉じる'), { ms: 500 }); await s.settle(200); await s.ring(t('RAG用の概要を作る')) }],
        ['作った概要は、横断検索の「RAG」に並びます。この案件では、まだ0件です。', async (s, ctx) => { await start()(s, ctx); await s.click(kind('RAG'), { ms: 400 }) }],
      ],
    },
    {
      title: 'うまく探すコツ',
      video: [
        ['最後に、うまく探すコツを3つ紹介します。', start()],
        ['1つめ。言葉は1つずつ、短く入れます。', async (s) => { await tips(0)(s); await tips(1)(s) }],
        ['短い言葉ほど、広く見つかります。多すぎたら、種類で絞ります。', async (s) => { await s.hideBoard(); await s.fill(box, '在庫', 250); await s.settle(300) }],
        ['空白をはさんで2つ入れると、このように、見つからないことがあります。', async (s) => { await s.fill(box, '転記 ミス', 200); await s.settle(300) }],
        ['2つめ。見つからないときは、別の言い方に変えます。', tips(2)],
        ['「数え間違い」に変えると、聞き取りの記録が見つかりました。', async (s) => { await s.hideBoard(); await s.fill(box, '数え間違い', 180); await s.settle(300); await s.ring(card(1, 'h2')) }],
        ['3つめ。用語の意味は、ここには出ません。「用語集」の画面で探します。', async (s) => { await tips(3)(s); await pause(2600)(s); await s.hideBoard(); await s.ring(side('用語集・用語対応表')) }],
        ['ナレッジ横断検索の説明は、以上です。気になる言葉を、1つ入れてみてください。', ring(box)],
      ],
    },
  ],
}
