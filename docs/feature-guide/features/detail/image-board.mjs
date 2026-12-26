import { button, c, go, l, pause, points, t } from '../dsl.mjs'

const uses = points('業務イメージボードを使う場面', ['打ち合わせで話しながら、その場で絵にする', '業務フローを作る前に、下書きをする', '画面や帳票の写真を並べて、説明する'])
const tips = points('うまく使うコツ', ['きれいさより、話の速さに合わせる', '1枚のボードには、1つの業務だけを描く', '同じボードを、2人で同時に直さない'])

// 描く道具（Excalidraw）は、図形を選ぶと色の一覧がダイアログ扱いになり t() l() が効かないので、CSS で指定する
const canvas = c('.excalidraw canvas.interactive')
const tool = (name) => c(`.excalidraw label:has([data-testid="toolbar-${name}"])`)
const colour = (code) => c(`.excalidraw [data-testid="color-top-pick-${code}"]`)
const undo = c('.excalidraw [aria-label="元に戻す"]')
const menuButton = c('.excalidraw [data-testid="main-menu-trigger"]')
const fullscreen = c('main button[title="全画面表示"]')
const folder = (name) => t(name, { tag: 'main button', nth: 0 })

/** 全画面のキャンバスの左上から数えた位置へ動かす。 */
const at = async (s, x, y, ms = 400) => { const box = await s.box(canvas); await s.moveTo(box.x + x, box.y + y, ms) }
const empty = async (s) => { await at(s, 500, 560, 300); await s.clickHere({ after: 150 }) }
const drawBox = async (s, x, ms = 500) => {
  await s.click(tool('rectangle'), { ms: 450, after: 100 })
  await s.drag(canvas, { by: [230, 100] }, { fromAt: [0, 0], startBy: [x, 250], ms })
}
const write = async (s, text) => { await s.press('Enter'); await pause(250)(s); await s.type(text, 90); await empty(s) }

/** 描き終わったボードの例。文字は1文字=20ピクセルで、四角の中央に置く。 */
const example = () => {
  const elements = []
  const word = (id, text, x, y, inside) => ({ id, type: 'text', text, originalText: text, x, y, width: text.length * 20, height: 25, fontSize: 20, fontFamily: 5, lineHeight: 1.25, textAlign: inside ? 'center' : 'left', verticalAlign: inside ? 'middle' : 'top', containerId: inside ?? null, strokeColor: '#1e1e1e' })
  const box = (id, text, x, color = 'transparent') => {
    elements.push({ id, type: 'rectangle', x, y: 200, width: 210, height: 90, strokeColor: '#1e1e1e', backgroundColor: color, fillStyle: 'solid', strokeWidth: 2, roughness: 1, roundness: { type: 3 }, boundElements: [{ type: 'text', id: `${id}-text` }] })
    elements.push(word(`${id}-text`, text, x + 105 - text.length * 10, 232, id))
  }
  const arrow = (id, x) => elements.push({ id, type: 'arrow', x, y: 245, width: 80, height: 0, points: [[0, 0], [80, 0]], strokeColor: '#1e1e1e', strokeWidth: 2, roughness: 1, endArrowhead: 'arrow', startArrowhead: null })
  box('arrive', '荷物が届く', 60)
  arrow('arrow-1', 275)
  box('count', '数を確かめる', 360, '#ffec99')
  arrow('arrow-2', 575)
  box('stock', '在庫に登録', 660)
  elements.push(word('reason', '数え直しが、週に2回ある', 360, 315))
  return { elements, files: {}, appState: { viewBackgroundColor: '#ffffff' } }
}

/** 案件のトップを開く。左のメニューは、会議や業務フローの名前が後から出て下へずれるので、出そろうまで待つ。 */
const home = async (s, ctx) => {
  await s.open(ctx.base)
  for (const text of ['発注DX週次定例', '調達']) await s.has(t(text, { tag: 'aside span, aside a, aside button, nav span, nav a, nav button' }), 3000)
}

export default {
  purpose: '業務の流れを、図形や文字、画像で自由に描く場所です。正式な図を作る前の、下書きに向いています。',
  // 画面の見方を説明するための、描き終わったボードを1枚置いておく
  prepare: async (ctx) => {
    const area = (await ctx.get(`/projects/${ctx.id}/sub-projects`)).find((item) => item.name === '検収')
    const board = await ctx.post(`/projects/${ctx.id}/image-boards`, { title: '検収の流れ（下書き）', subProjectId: area?.id })
    await ctx.patch(`/image-boards/${board.id}`, { scene: example() })
  },
  chapters: [
    {
      title: '業務イメージボードでできること',
      video: [
        ['業務イメージボードの使い方を、くわしく説明します。', home],
        ['左のメニューから「業務イメージボード」を開きます。', async (s) => { await s.menu('業務イメージボード') }],
        ['白い紙に手で描くように、四角や矢印で、仕事の流れを表す場所です。', async (s) => { await at(s, 165, 245, 900); await pause(500)(s); await at(s, 465, 245, 700); await pause(500)(s); await at(s, 765, 245, 700) }],
        ['書き方の決まりはありません。思いついたことから、置いていけます。', async (s) => { await at(s, 480, 328, 900) }],
        ['描いたボードは、プロジェクトの中に残るので、後から見直せます。', async (s) => { await s.ring(t('検収の流れ（下書き）', { nth: 0 })) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、打ち合わせで話しながら、その場で絵にするときです。', uses(1)],
        ['みんなで同じ絵を見ると、思い違いに、その場で気づきやすくなります。', pause(3500)],
        ['2つめは、業務フローを作る前に、下書きをするときです。', uses(2)],
        ['3つめは、画面や帳票の写真を並べて、説明するときです。', uses(3)],
      ],
    },
    {
      title: '画面の見方',
      video: [
        ['まず、画面の見方です。', go('/image-board')],
        ['左は、ボードの一覧です。「発注」や「検収」など、業務の領域で分かれます。', async (s) => { await s.ring(t('ボード一覧', { nth: 0 })); await pause(1800)(s); await s.trace([folder('発注'), folder('検収')], { ms: 600, stay: 500 }) }],
        ['領域の名前を押すと、中のボードをたたんだり、開いたりできます。', async (s) => { await s.ring(null); await s.click(folder('検収'), { ms: 500 }); await pause(1200)(s); await s.click(folder('検収'), { ms: 200 }) }],
        ['右は、絵を描く場所です。例として、検収の流れを描いてあります。', async (s) => { await s.ring(null); await at(s, 165, 245, 700); await pause(400)(s); await at(s, 765, 245, 1500) }],
        ['黄色い四角は、困っている作業です。下に、理由を書き添えてあります。', async (s) => { await at(s, 465, 245, 700); await pause(1700)(s); await at(s, 480, 330, 700) }],
        ['上に並ぶのが、道具です。四角や矢印、文字、画像などがあります。', async (s) => { await s.look(tool('arrow'), 2.1, { at: [0.5, 2] }); await s.trace([tool('rectangle'), tool('arrow'), tool('text'), tool('image')], { ms: 400, stay: 250 }) }],
        ['カーソルの形の道具は、置いた物を選んだり、動かしたりするときに使います。', async (s) => { await s.ring(tool('selection')) }],
        ['左下のプラスとマイナスで、表示の大きさを変えられます。', async (s) => { await s.look(null); await s.ring(c('.excalidraw .zoom-actions')) }],
      ],
    },
    {
      title: '新しいボードを作る',
      video: [
        ['では、発注の流れを描いてみましょう。', go('/image-board')],
        ['一覧の「発注」の右にある、プラスの印を押します。', async (s) => { await s.ring(l('発注 にボードを作成')); await pause(1500)(s); await s.ring(null); await s.click(l('発注 にボードを作成'), { ms: 500 }); await s.settle(500) }],
        ['新しいボードが開きます。上の欄に、名前を付けましょう。', async (s) => { await s.fill(l('ボード名'), '発注の流れ（下書き）', 120) }],
        ['名前は、ほかの場所を押すと保存されます。', async (s) => { await pause(900)(s); await at(s, 500, 420, 700); await s.clickHere() }],
        ['「下書き」と付けておくと、決まった図と間違えにくくなります。', async (s) => { await s.look(l('ボード名'), 1.7); await s.ring(l('ボード名')) }],
        ['名前の下の欄では、ボードを別の領域へ移せます。', async (s) => { await s.ring(l('領域を移動', { nth: 0 })) }],
        ['右上の印を押すと、画面いっぱいに広がります。', async (s) => { await s.look(null); await s.ring(fullscreen); await pause(1300)(s); await s.ring(null); await s.click(fullscreen, { ms: 700 }) }],
        ['元の大きさに戻すときは、もう一度、同じ印を押します。', async (s) => { await s.ring(c('main button[title*="全画面を解除"]')) }],
      ],
    },
    {
      title: '四角と矢印で、流れを描く',
      video: [
        ['ここから、絵を描いていきます。', null],
        ['四角の道具を選び、置きたい所で、斜めに引っぱります。', async (s) => { await s.ring(tool('rectangle')); await pause(1000)(s); await s.ring(null); await drawBox(s, 320, 900) }],
        ['続けてエンターキーを押すと、四角の中に文字を書けます。', async (s) => { await pause(1300)(s); await write(s, '見込みを受け取る') }],
        ['その右に、「在庫を確認する」の四角を足します。', async (s) => { await drawBox(s, 700); await write(s, '在庫を確認する') }],
        ['さらに右には、「発注書を送る」と書いた四角です。', async (s) => { await drawBox(s, 1080); await write(s, '発注書を送る') }],
        ['「受け取る」「確認する」のように、動きの言葉で書くと伝わります。', async (s) => { for (const x of [435, 815, 1195]) { await at(s, x, 300, 500); await pause(400)(s) } }],
        ['矢印の道具で、四角の端から次の四角の端まで引っぱると、つながります。', async (s) => { for (const x of [552, 932]) { await s.click(tool('arrow'), { ms: 450, after: 100 }); await s.drag(canvas, { by: [146, 0] }, { fromAt: [0, 0], startBy: [x, 300], ms: 600 }) } }],
        ['間違えたときは、左下の「元に戻す」の印で、1つ前に戻れます。', async (s) => { await empty(s); await s.ring(undo) }],
        ['細かい形は、後で直せます。まずは、仕事の順番どおりに並べましょう。', async (s) => { await s.ring(null); await at(s, 435, 380, 700); await at(s, 1195, 380, 1800) }],
      ],
    },
    {
      title: '色と言葉で、伝わりやすくする',
      video: [
        ['次は、伝わりやすくしていきます。', null],
        ['まず、困りごとのある作業を押して選びます。', async (s) => { await s.ring(null); await at(s, 815, 300, 800); await s.clickHere() }],
        ['左に出た「背景」の色から、黄色を選びます。', async (s) => { await pause(900)(s); await s.click(colour('#ffec99'), { ms: 900 }) }],
        ['色の意味は、先に決めておきます。ここでは、黄色が困りごとの印です。', async (s) => { await at(s, 815, 300, 900) }],
        ['四角を動かすと、つながった矢印も一緒に動きます。', async (s) => { await s.drag(canvas, { by: [0, 90] }, { fromAt: [0, 0], startBy: [740, 270], ms: 900 }) }],
        ['次に、文字の道具で、図の下に困っている理由を書きます。', async (s) => { await s.click(tool('text'), { ms: 700, after: 150 }); await at(s, 660, 500, 500); await s.clickHere({ after: 150 }); await s.type('在庫の書き写しで、間違いが多い', 75) }],
        ['走り書きや、線を足したいときは、鉛筆の道具が使えます。', async (s) => { await empty(s); await s.click(tool('freedraw'), { ms: 600, after: 100 }); await s.drag(canvas, { by: [300, 6] }, { fromAt: [0, 0], startBy: [660, 540], ms: 900 }) }],
        ['理由も書いておくと、後で見た人に、話の中身が伝わります。', async (s) => { await s.click(tool('selection'), { ms: 500 }); await at(s, 800, 500, 900) }],
      ],
    },
    {
      title: '画像を貼る、書き出す',
      video: [
        ['続いて、画像の使い道です。', null],
        ['画像の道具を押すと、手元の写真や、画面の写しを選んで貼れます。', async (s) => { await s.ring(tool('image')) }],
        ['実際の発注書の写真があると、初めて見る人にも、話が通じやすくなります。', async (s) => { await pause(1500)(s); await at(s, 1195, 470, 900) }],
        ['画像も、四角と同じように、動かしたり、大きさを変えたりできます。', async (s) => { await at(s, 1195, 600, 1200) }],
        ['描いたものは、自動で保存されます。上の「保存済み」が目印です。', async (s) => { await s.ring(t('保存済み', { exact: true })) }],
        ['資料に載せるときは、左上のメニューから「画像のエクスポート」を選びます。', async (s) => { await s.ring(null); await s.click(menuButton, { ms: 800 }); await s.ring(c('.excalidraw [data-testid="image-export-button"]')); await pause(1700)(s); await s.ring(null); await s.click(c('.excalidraw [data-testid="image-export-button"]'), { ms: 500 }) }],
        ['「PNG」を押すと、画像として、手元のパソコンに保存できます。', async (s) => { await s.ring(c('.ImageExportModal button', { nth: 0 })) }],
        ['Brain Proを使っていない人にも、この画像を渡せば、見てもらえます。', async (s) => { await s.ring(null); await s.trace([c('.ImageExportModal canvas, .ImageExportModal__preview', { nth: 0 })], { ms: 700 }) }],
        ['同じメニューの「キャンバスのリセット」は、全部を消すので、注意してください。', async (s) => { await s.ring(null); await s.press('Escape'); await pause(500)(s); await s.click(menuButton, { ms: 600 }); await s.ring(c('.excalidraw [data-testid="clear-canvas-button"]')) }],
      ],
    },
    {
      title: 'うまく使うコツ',
      video: [
        ['最後に、うまく使うコツを3つ紹介します。', go('/image-board')],
        ['1つめは、きれいに描こうとしないこと。話の速さに合わせて置いていきます。', async (s) => { await tips(0)(s); await tips(1)(s) }],
        ['2つめは、1枚のボードに、1つの業務だけを描くことです。', tips(2)],
        ['3つめは、2人で同時に直さないこと。後から保存した内容で、上書きされます。', tips(3)],
        ['使わなくなったボードは、一覧のごみ箱の印で消せます。元には戻せません。', async (s) => { await s.hideBoard(); await s.look(t('検収の流れ（下書き）', { nth: 0 }), 1.7); await s.point(t('検収の流れ（下書き）', { nth: 0 })); await s.ring(l('削除', { nth: -1 })) }],
        ['担当と順番が決まったら、「業務フロー」に描き直して、正式な図にします。', async (s) => { await s.look(null); await s.ring(t('業務フロー', { exact: true, tag: 'aside a, aside button, nav a, nav button' })) }],
        ['業務イメージボードの説明は、以上です。まずは打ち合わせを1枚の絵にしてみてください。', async (s) => { await s.ring(l('発注 にボードを作成')) }],
      ],
    },
  ],
}
