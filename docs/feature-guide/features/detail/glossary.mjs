import { button, c, go, l, pause, points, ring, t } from '../dsl.mjs'

/** 入力欄から外して保存する（ほかの欄へ移さず、画面も動かさない）。 */
const blur = (s) => s.frame.evaluate(() => document.activeElement?.blur())

/** 画面を開き、一覧の中身が出るまで待つ（読み込みの途中で操作を始めない）。 */
const ready = (s) => s.find(c('main tbody tr input'), { timeout: 15000 })
const start = (path) => async (s, ctx) => { await go(path)(s, ctx); await ready(s); await s.settle(200) }

/** 用語の行の、col 列目。列は 1=開くボタン 3=正式用語 4=意味 5=どこを信じるか 7=状態 8=対応。 */
const line = (name) => `main tbody tr:has(> td:nth-child(3) > input[value="${name}"])`
const at = (name, col, inner = '') => c(`${line(name)} > td:nth-child(${col}) ${inner}`)
const head = (text) => t(text, { tag: 'main thead th, main thead button' })
const field = (hint) => c(`main input[placeholder="${hint}"]`, { nth: 0 })
/** 開いた行の中の「用語対応」。 */
const editor = 'main td[colspan="8"]'
const word = (nth, col, inner) => c(`${editor} table tbody tr:nth-child(${nth}) td:nth-child(${col}) ${inner}`)

const uses = points('用語集を使う場面', ['案件の始めに、言葉の意味をそろえる', '会議や資料で、知らない言葉に出会う', 'システムの項目名が、何を指すかを調べる'])
const tips = points('気をつけること', ['用語を削除すると、中の呼び方も消える', '使わない言葉は「廃止」にして残す', '意味が分かれやすい言葉から登録する'])

export default {
  purpose: 'プロジェクトで使う言葉の意味をそろえ、呼び方の違いをつなぎます。登録のしかたから、会議での使い方まで説明します。',
  chapters: [
    {
      title: '用語集でできること',
      video: [
        ['用語集の使い方を、くわしく説明します。', start('/glossary')],
        ['プロジェクトで使う言葉の意味を、1つにそろえるための画面です。', async (s) => { await s.trace([at('発注', 3, 'input'), at('発注', 4, 'textarea')], { ms: 500, stay: 700 }) }],
        ['同じものを、人によって違う名前で呼ぶと、話がすれ違います。', async (s) => { await s.ring(c(line('仕入先'))) }],
        ['たとえば、仕入先を「メーカー」と呼ぶ人も、「業者」と呼ぶ人もいます。', async (s) => { await s.click(at('仕入先', 1, 'button'), { ms: 600 }); await s.settle(300); await s.trace([word(1, 3, 'input'), word(3, 3, 'input')], { ms: 500, stay: 400 }) }],
        ['意味をそろえておくと、読む人ごとの思い違いを減らしやすくなります。', async (s) => { await s.ring(at('仕入先', 4, 'textarea')) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、案件の始めに、言葉の意味をそろえるときです。', uses(1)],
        ['2つめは、会議や資料で、知らない言葉に出会ったときです。', uses(2)],
        ['3つめは、システムの項目名が、何を指すかを調べる場合です。', uses(3)],
      ],
    },
    {
      title: '一覧の見方',
      video: [
        ['まず、一覧の見方です。', go('')],
        ['左のメニューの「共通マスタ」にある、「用語集」を開きます。', async (s) => { await s.menu('用語集・用語対応表'); await ready(s) }],
        ['1行が、1つの言葉です。「正式用語」が、みんなで使う名前です。', async (s) => { await s.ring(head('正式用語')); await pause(1700)(s); await s.trace([at('発注', 3, 'input'), at('有効在庫', 3, 'input')], { ms: 300, stay: 300 }) }],
        ['「意味」には、それが何かを、短く書きます。', async (s) => { await s.look(at('有効在庫', 4, 'textarea'), 1.8); await s.ring(at('有効在庫', 4, 'textarea')) }],
        ['その右は、情報が食い違ったときに、どこを信じるかです。', async (s) => { await s.look(at('有効在庫', 5, 'input'), 1.8); await s.ring(at('有効在庫', 5)) }],
        ['「有効在庫」なら、「基幹システム」の数を信じる、と決めています。', async (s) => { await s.look(at('有効在庫', 4, 'textarea'), 1.4); await s.trace([at('有効在庫', 3, 'input'), at('有効在庫', 5, 'input')], { ms: 400, stay: 500 }) }],
        ['決めておくと、数が合わないときに、どちらを直すかで迷いません。', async (s) => { await s.ring(at('有効在庫', 5)) }],
        ['「状態」は、決まった言葉か、まだ話し合っている言葉かを表します。', async (s) => { await s.look(at('発注点', 7, 'select'), 1.8); await s.trace([at('発注点', 7, 'select'), at('検収', 7, 'select')], { ms: 400, stay: 900 }) }],
        ['「対応」の数は、別の呼び方が、いくつ登録されているかです。', async (s) => { await s.ring(at('発注点', 8, 'button')) }],
        ['見出しを押すと並べ替わります。仲間ごとに並べると、抜けを探せます。', async (s) => { await s.look(null); await s.click(head('カテゴリ'), { ms: 700 }) }],
      ],
    },
    {
      title: '用語を追加する',
      video: [
        ['では、新しい用語を1つ足してみます。', start('/glossary')],
        ['発注業務でよく出る、「納期」を登録します。', async (s) => { await s.fill(field('例：得意先'), '納期', 250) }],
        ['「概念コード」は、用語の番号です。続きの番号を入れます。', async (s) => { await s.fill(field('CPT-001'), 'CPT-006', 120) }],
        ['「カテゴリ」は、言葉の仲間分けです。ここでは「取引」にします。', async (s) => { await s.fill(field('例：取引先'), '取引', 250) }],
        ['どこを信じるかには、「発注書」と入れます。', async (s) => { await s.fill(field('例：基幹システム'), '発注書', 200) }],
        ['まだ決まっていない所は、空のままでも、追加できます。', async (s) => { await s.trace([field('CPT-001'), field('例：基幹システム')], { ms: 600, stay: 500 }) }],
        ['「追加」を押すと、一覧に入ります。', async (s) => { await s.click(button('追加'), { ms: 700 }); await s.settle(500) }],
        ['追加した行の「意味」に、説明を書きます。', async (s) => { await s.fill(at('納期', 4, 'textarea'), '仕入先が、品物を届けると約束した日', 70) }],
        ['入力欄の外を押すと、自動で保存されます。保存のボタンはありません。', async (s) => { await pause(700)(s); await s.away(); await s.settle(400) }],
        ['追加した用語は、初めから「確定」です。相談中なら「検討中」にします。', async (s) => { await s.ring(at('納期', 7, 'select')) }],
        ['意味は、この仕事を知らない人が読んでも、分かる言葉で書きます。', async (s) => { await s.ring(at('納期', 4, 'textarea')) }],
      ],
    },
    {
      title: '呼び方の違いをつなぐ',
      video: [
        ['次は、呼び方の違いをつなぎます。', start('/glossary')],
        ['「仕入先」の左端を押すと、下に「用語対応」が開きます。', async (s) => { await s.ring(at('仕入先', 1, 'button')); await pause(900)(s); await s.click(at('仕入先', 1, 'button'), { ms: 300 }); await s.settle(300) }],
        ['現場では「メーカー」と呼ばれ、DBの中では、英語の名前です。', async (s) => { await s.look(word(1, 3, 'input'), 1.5, { at: [0.35, 0.4] }); await s.trace([word(1, 3, 'input'), word(2, 3, 'input')], { ms: 600, stay: 900 }) }],
        ['「使用禁止」は、使わないと決めた言い方です。', async (s) => { await s.ring(word(3, 1, 'select')) }],
        ['「業者」は、運送会社なども指すので、誤解のもとになります。', async (s) => { await s.ring(word(3, 3, 'input')) }],
        ['呼び方を1つ足します。まず、どこでの呼び方かを選びます。', async (s) => { await s.look(null); await s.scroll(c('main h1'), 300, 400); await s.choose(c(`${editor} div.border-t select`), '画面項目') }],
        ['画面での名前を入れて、「対応を追加」を押します。', async (s) => { await s.fill(c(`${editor} div.border-t input`, { nth: 1 }), '仕入先コード', 110); await s.click(button('対応を追加'), { ms: 400 }); await s.settle(400) }],
        ['これで、画面の項目が、どの言葉を指すのかが分かります。', async (s) => { await s.ring(c(`${editor} table tbody tr:nth-child(4)`)) }],
        ['呼び方を消すときは、確認が出ません。行を間違えないようにしてください。', async (s) => { await s.ring(word(4, 5, 'button')) }],
        ['下の「備考」には、似た言葉との違いを書いておきます。', async (s) => { await s.fill(c(`${editor} textarea`), '納品先とは別。納品先は、品物を届ける場所', 70); await blur(s) }],
      ],
    },
    {
      title: '言葉を探す',
      video: [
        ['続いて、言葉の探し方です。', start('/glossary')],
        ['倉庫の人が言う、「荷受け」で探してみます。', async (s) => { await s.fill(l('横断検索'), '荷受け', 200); await s.settle(300) }],
        ['正式な名前の「検収」が見つかりました。', async (s) => { await s.ring(at('検収', 3, 'input')) }],
        ['このように、現場の言い方から、正式な言葉にたどり着けます。', async (s) => { await s.click(at('検収', 1, 'button'), { ms: 700 }); await s.settle(300); await s.ring(word(1, 3, 'input')) }],
        ['DBの項目名でも探せます。システムの資料を読むときに便利です。', async (s) => { await s.fill(l('横断検索'), 'reorder', 110); await s.settle(300); await s.ring(at('発注点', 3, 'input')) }],
        ['仲間だけを見たいときは、カテゴリのボタンで絞ります。', async (s) => { await s.fill(l('横断検索'), ''); await s.press('Backspace'); await s.click(t('在庫', { tag: 'main button[role=tab]' }), { ms: 700 }); await s.settle(200) }],
        ['ボタンの数字は、その仲間に入っている用語の数です。', async (s) => { await s.trace([t('取引', { tag: 'main button[role=tab]' }), t('在庫', { tag: 'main button[role=tab]' })], { ms: 400, stay: 500 }) }],
        ['見終わったら、「すべて」に戻します。', async (s) => { await s.click(t('すべて', { tag: 'main button[role=tab]' }), { ms: 700 }) }],
      ],
    },
    {
      title: '会議で言葉を決める',
      video: [
        ['ここで、会議での使い方を1つ紹介します。', start('/glossary')],
        ['「状態」の見出しを押して並べ替えると、「検討中」の言葉を集められます。', async (s) => { await s.click(head('状態'), { ms: 500 }); await pause(600)(s); await s.click(head('状態'), { ms: 100 }) }],
        ['「検収」は、まだ「検討中」です。どこまでの作業かが決まっていません。', async (s) => { await s.ring(at('検収', 7, 'select')); await pause(2200)(s); await s.ring(at('検収', 4, 'textarea')) }],
        ['倉庫は、数を確かめるまで。購買部は、伝票を合わせるまでと考えました。', async (s) => { await s.look(at('検収', 4, 'textarea'), 1.7); await s.ring(at('検収', 4, 'textarea')) }],
        ['会議で話して決めたら、「意味」にその範囲を書き足します。', async (s) => { await s.append(at('検収', 4, 'textarea'), '。伝票を合わせるまで', 110); await blur(s) }],
        ['続けて、「状態」を「確定」に変えます。', async (s) => { await s.look(null); await s.choose(at('検収', 7, 'select'), '確定'); await s.settle(300) }],
        ['「確定」と付いていれば、ほかの人も、そのまま資料に使えます。', async (s) => { await s.ring(at('検収', 7, 'select')) }],
      ],
    },
    {
      title: '気をつけること',
      video: [
        ['最後に、気をつけることを3つ紹介します。', start('/glossary')],
        ['1つめ。用語を削除すると、中に書いた呼び方も、一緒に消えます。', async (s) => { await tips(0)(s); await tips(1)(s) }],
        ['2つめ。使わなくなった言葉は、「廃止」にして残します。', tips(2)],
        ['そうすると、古い資料に出てきたときにも、意味を調べられます。', async (s) => { await s.hideBoard(); await s.ring(at('検収', 7, 'select')) }],
        ['3つめ。数を増やすより、意味が分かれやすい言葉から登録します。', tips(3)],
        ['用語集の説明は、以上です。よく聞き返される言葉を、1つ登録してみてください。', async (s) => { await s.hideBoard(); await s.ring(field('例：得意先')) }],
      ],
    },
  ],
}
