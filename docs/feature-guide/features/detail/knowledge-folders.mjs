import { button, c, go, l, pause, points, ring, t } from '../dsl.mjs'

const uses = points('フォルダを使う場面', ['散らばった資料を、目的ごとにまとめる', '途中から入った人に、読む資料を伝える', 'まだ分けていない資料を見つける'])
const word = l('フォルダ内を検索')
/** 左の一覧にある棚。 */
const shelf = (name) => c(`main aside[aria-label="フォルダツリー"] button[aria-label="${name}"]`)
/** 左の一覧の、すべて・未分類。 */
const filter = (name) => t(name, { exact: true, tag: 'main [role="treeitem"] button' })
const card = (nth) => c('main article', { nth })
const check = (nth) => c('main article input[type=checkbox]', { nth })
const title = (nth) => c('main article button', { nth })

/** 検索の欄を入れ替える。押すボタンは無く、入れるとすぐに絞られる。 */
const search = (text, delay) => async (s) => {
  await s.fill(word, '', delay)
  await s.press('Backspace')
  await s.type(text, delay)
  await s.settle(300)
}

export default {
  purpose: '集めた資料や会話を、用途ごとの棚に分けて並べます。棚の用意、資料の分け方、直し方を説明します。',
  chapters: [
    {
      title: 'フォルダでできること',
      video: [
        ['フォルダの使い方を、くわしく説明します。', go('/knowledge/folders')],
        ['ここは、集めた資料やチャットの会話を、用途ごとの棚に分ける画面です。', async (s) => { await s.trace([card(0), card(2)], { ms: 900, stay: 700 }) }],
        ['分けても、元の置き場所は変わりません。1つの資料を、いくつもの棚に入れられます。', ring(t('資料の保存場所を変えずに', { tag: 'main p' }))],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、散らばった資料を、目的ごとにまとめるときです。', uses(1)],
        ['2つめは、途中から入った人に、読んでほしい資料を伝えるときです。', uses(2)],
        ['3つめは、まだ分けていない資料を見つけるときです。', uses(3)],
      ],
    },
    {
      title: '棚を用意する',
      video: [
        ['まず、棚を用意します。資料を集める前に、入れる場所を決めておくと迷いません。', async (s, ctx) => { await s.open(ctx.base); await s.settle(300) }],
        ['左のメニューの「ナレッジ」にある、「フォルダ」を開きます。', async (s) => { await s.menu('フォルダ') }],
        ['いちから考えなくても、右下の「構成テンプレート」に、棚の型があります。', ring(t('構成テンプレート', { tag: 'main h2' }))],
        ['「プロジェクト標準を適用」を押すと、背景から成果物までの棚が、まとめてできます。', async (s) => { await s.click(button('プロジェクト標準を適用'), { ms: 900 }); await s.settle(300); await s.trace([shelf('05_成果物')], { ms: 600, stay: 300 }) }],
        ['後からもう一度押しても、同じ名前の棚は増えません。安心して試せます。', ring(button('プロジェクト標準を適用'))],
        ['足りない棚は、自分で足します。名前は「在庫の連携」です。', async (s) => { await s.look(t('フォルダ管理', { tag: 'main h2' }), 1.6, { at: [0.5, 5] }); await s.fill(c('#new-folder-name'), '在庫の連携', 130) }],
        ['「作成先」で要件の棚を選ぶと、その中に作られます。', async (s) => { await s.choose(c('#new-folder-parent'), '02_要件'); await s.click(button('フォルダを作成'), { ms: 600 }); await s.look(null); await s.ring(shelf('在庫の連携')) }],
      ],
    },
    {
      title: '資料を棚に入れる',
      video: [
        ['次に、資料を棚に入れます。', null],
        ['上の欄に「在庫データ」と入れると、関係のある資料だけが残ります。', search('在庫データ', 220)],
        ['入れたい資料に、チェックを付けます。まとめて選んでもかまいません。', async (s) => { await s.click(check(0), { ms: 700 }); await pause(500)(s); await s.click(check(1), { ms: 700 }) }],
        ['右側で、入れる棚を選びます。続けて、「分類」のボタンを押します。', async (s) => { await s.look(l('分類先: 在庫の連携'), 1.6); await s.click(l('分類先: 在庫の連携'), { ms: 500 }); await s.click(t('件を分類', { tag: 'main button' }), { ms: 450 }); await s.settle(200) }],
        ['資料の下に、棚の名前が付きました。左の数字は、入っている件数です。', async (s) => { await s.look(card(0), 1.5, { at: [0.2, 0.7] }); await s.ring(t('在庫の連携', { exact: true, tag: 'main article span', nth: 0 })); await pause(1300)(s); await s.ring(shelf('在庫の連携')) }],
        ['チェックは残ったままです。次の資料に移る前に、外しておきましょう。', async (s) => { await s.look(null); await s.click(check(0), { ms: 600 }); await s.click(check(1), { ms: 400 }); await s.click(l('分類先: 在庫の連携'), { ms: 600 }) }],
        ['1件だけなら、資料をつかんで、左の棚まで動かす方法もあります。', async (s) => { await s.drag(title(2), shelf('03_設計'), { ms: 900 }); await s.ring(shelf('03_設計')) }],
      ],
    },
    {
      title: '棚から読む、直す',
      video: [
        ['棚に入れたら、今度は、読みたい棚から開きます。', async (s) => { await search('', 0)(s) }],
        ['左で棚の名前を押すと、その中の資料だけが並びます。', async (s) => { await s.click(shelf('在庫の連携'), { ms: 900 }); await s.settle(200) }],
        ['上の階層の棚を選んでも、下の棚の資料までは出ません。', async (s) => { await s.point(shelf('02_要件'), { ms: 700 }); await s.ring(shelf('在庫の連携')) }],
        ['資料の名前を押すと、右側に「元ページを開く」と「所属先」が出ます。', async (s) => { await s.click(title(0), { ms: 700 }); await s.settle(100); await s.look(t('元ページを開く', { tag: 'main a' }), 1.6); await s.ring(t('元ページを開く', { tag: 'main a' })) }],
        ['入れる棚を間違えたら、「所属先」のチェックを外せば直せます。', ring(l('所属先: 在庫の連携'))],
        ['「未分類」を押すと、まだどの棚にも入れていない資料が見つかります。', async (s) => { await s.look(null); await s.click(filter('未分類'), { ms: 900 }); await s.settle(300); await s.ring(filter('未分類')) }],
      ],
    },
    {
      title: '気をつけること',
      video: [
        ['最後に、気をつけることです。', async (s) => { await s.click(shelf('02_要件')); await s.settle(200) }],
        ['棚を消す前に、「削除内容を確認」で、消える数を見ておきます。', async (s) => { await s.click(t('削除内容を確認', { tag: 'main button' }), { ms: 900 }); await s.settle(100); await s.ring(t('分類を削除します', { tag: 'main p' })) }],
        ['中の棚も一緒に消えます。元の資料は、消えずに残ります。', async (s) => { await s.look(t('分類を削除します', { tag: 'main p' }), 1.8); await s.ring(t('分類を削除します', { tag: 'main p' })) }],
        ['フォルダの説明は、以上です。まず、標準の棚を作って、3つほど入れてみてください。', async (s) => { await s.look(null); await s.ring(shelf('在庫の連携')) }],
      ],
    },
  ],
}
