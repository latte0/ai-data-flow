import { button, c, go, l, pause, points, ring, t } from '../dsl.mjs'

const uses = points('変更履歴を使う場面', ['前と内容が違う理由を知る', '打ち合わせの前に、変わった所を確かめる', '登録がうまくいったかを確かめる'])

const kind = l('対象種別で絞り込み')
const action = l('アクションで絞り込み')
const show = (nth) => t('内容を表示', { nth })
const body = (nth) => c('main tbody pre', { nth })
const changed = t('在庫データを毎晩取り込む', { nth: 0 })
const wait = (ms) => new Promise((done) => setTimeout(done, ms))

export default {
  purpose: '誰が、いつ、何を変えたかを、後から確かめられます。一覧の読み方から、絞り込み方、変更の中身の見方まで説明します。',
  // 見本データには「作成」しか無いので、書き直しと、失敗した操作を足す
  prepare: async (ctx) => {
    const digests = await ctx.get(`/projects/${ctx.id}/daily-digests`)
    await ctx.post(`/projects/${ctx.id}/daily-digests`, { date: digests[0].date.slice(0, 10), title: digests[0].title, content: '同じ日の分' }).catch(() => {})
    await wait(300)
    const { tasks } = await ctx.get(`/projects/${ctx.id}/tasks`)
    const task = tasks.find((item) => item.title.includes('発注案の数量')) ?? tasks[0]
    await ctx.put(`/tasks/${task.id}`, { title: task.title, status: 'IN_PROGRESS', progress: 20 })
    await wait(300)
    const stock = (await ctx.get(`/requirements/project/${ctx.id}`)).find((item) => item.title === '在庫データを毎晩取り込む')
    await ctx.put(`/requirements/${stock.id}`, { title: stock.title, description: '翌朝7時までに最新の有効在庫を反映する', priority: 'HIGH' })
    await wait(300)
  },
  chapters: [
    {
      title: '変更履歴でできること',
      video: [
        ['変更履歴の使い方を、くわしく説明します。', go('/history')],
        ['変更履歴は、誰が、いつ、何を変えたかの記録です。', async (s) => { await s.trace([t('操作者', { exact: true, tag: 'main th' }), t('時刻', { exact: true, tag: 'main th' }), t('対象', { exact: true, tag: 'main th' })], { ms: 550, stay: 300 }) }],
        ['登録や書き直しをすると、自動で残ります。書き込む手間はありません。', async (s) => { await s.trace([c('main tbody tr', { nth: 0 }), c('main tbody tr', { nth: 2 }), c('main tbody tr', { nth: 4 })], { ms: 700, stay: 450 }) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、前と内容が違っていて、理由を知りたいときです。', uses(1)],
        ['2つめは、打ち合わせの前に、変わった所を確かめるときです。', uses(2)],
        ['3つめは、登録がうまくいったかを、確かめるときです。', uses(3)],
      ],
    },
    {
      title: '一覧の読み方',
      video: [
        ['では、一覧の読み方から見ていきましょう。', async (s, ctx) => { await s.open(ctx.base) }],
        ['左のメニューから「変更履歴」を開きます。', async (s) => { await s.menu('変更履歴') }],
        ['上にあるほど、新しい記録です。', ring(c('main tbody tr', { nth: 0 }))],
        ['「操作者」には、変えた人のメールアドレスが出ます。', async (s) => { await s.look(t('demo@iplot.local', { nth: 0 }), 1.7, { at: [0.6, 4] }); await s.ring(t('demo@iplot.local', { nth: 0 })) }],
        ['「対象」は、どの情報を変えたかです。ここでは、要求定義です。', async (s) => { await s.point(t('要求定義', { exact: true, tag: 'main td', nth: 0 })); await s.ring(t('要求定義', { exact: true, tag: 'main td', nth: 0 })) }],
        ['「アクション」には、作成、更新、削除のどれかが出ます。', async (s) => { await s.trace([t('更新', { exact: true, tag: 'main tbody span', nth: 0 }), t('作成', { exact: true, tag: 'main tbody span', nth: 1 })], { ms: 800, stay: 700 }) }],
        ['「内容」には、変えたものの名前が出ます。', async (s) => { await s.look(null); await s.ring(changed) }],
      ],
    },
    {
      title: '見たい記録に絞り込む',
      video: [
        ['記録が多いときは、上の欄で絞り込みます。', go('/history')],
        ['「対象種別」で「要求定義」を選ぶと、要求の記録だけになります。', async (s) => { await s.ring(kind); await pause(900)(s); await s.choose(kind, '要求定義') }],
        ['「アクション」で「更新」を選ぶと、書き直した分だけが残ります。', async (s) => { await s.ring(action); await pause(900)(s); await s.choose(action, '更新') }],
        ['「いつの間にか変わっていた」を調べるときは、この形が便利です。', ring(changed)],
        ['全部の記録に戻すときは、両方を「すべて」にします。', async (s) => { await s.choose(kind, 'すべて'); await s.choose(action, 'すべて') }],
        ['見出しを押すと、並べ替えもできます。「対象」なら、種類ごとに並びます。', async (s) => { await s.click(t('対象', { exact: true, tag: 'main th button, main th' }), { ms: 900 }); await pause(700)(s); await s.trace([c('main tbody tr', { nth: 1 }), c('main tbody tr', { nth: 5 })], { ms: 700 }) }],
        ['1ページに出るのは50件です。続きは、下の「次へ」で見ます。', async (s) => { await s.point(button('次へ'), { ms: 900 }); await s.ring(button('次へ')) }],
      ],
    },
    {
      title: '変更の中身を見る',
      video: [
        ['次は、変更の中身を見てみましょう。', async (s, ctx) => { await s.open(`${ctx.base}/history`); await s.choose(kind, '要求定義') }],
        ['行の右にある「内容を表示」を押します。', async (s) => { await s.ring(show(0)); await pause(900)(s); await s.click(show(0)); await s.ring(null) }],
        ['左の英語が項目の名前、右側が、そのとき入れた値です。', async (s) => { await s.look(body(0), 1.7, { at: [0.3, 0.5] }); await s.ring(body(0)) }],
        ['ここでは、説明が「翌朝7時までに」と書き直されています。', ring(body(0))],
        ['前の値は、ここには出ません。同じものの、前の記録と比べます。', async (s) => { await s.look(null); await s.point(t('在庫データを毎晩取り込む', { nth: -1 }), { ms: 900 }); await s.ring(t('在庫データを毎晩取り込む', { nth: -1 })) }],
        ['開くと、「翌朝8時までに」でした。1時間早まったことが分かります。', async (s) => { await s.click(show(1), { ms: 700 }); await s.look(body(1), 1.7, { at: [0.3, 0.2] }); await s.ring(body(1)) }],
        ['パスワードのような秘密の情報は、伏せた形で残ります。', async (s) => { await pause(700)(s); await s.look(null) }],
      ],
    },
    {
      title: '気をつける所',
      video: [
        ['最後に、気をつける所です。', go('/history')],
        ['灰色で線が引かれた行は、失敗した操作です。', async (s) => { await s.look(t('失敗', { exact: true, nth: 0 }), 1.7, { at: [0, 0] }); await s.ring(t('失敗', { exact: true, nth: 0 })) }],
        ['この画面から、前の状態に戻すことはできません。', async (s) => { await s.look(null); await s.ring(c('main tbody tr', { nth: 0 })) }],
        ['中身を見ながら、それぞれの画面で直してください。', async (s) => { await s.trace([show(0)], { ms: 900 }) }],
        ['消したときは、いつ、誰が消したかだけが残ります。中身は残りません。', async (s) => { await s.trace([t('時刻', { exact: true, tag: 'main th' }), t('操作者', { exact: true, tag: 'main th' })], { ms: 900, stay: 700 }) }],
        ['出るのは、新しい300件までです。気づいたら早めに調べましょう。', async (s) => { await s.look(t('最新 300 件まで'), 1.7); await s.ring(t('最新 300 件まで')) }],
        ['記録を見られるのは、会社の管理者だけです。', async (s) => { await s.look(null); await s.ring(t('のみ閲覧可')) }],
        ['変更履歴の説明は、以上です。最近の変更を、1つ開いてみてください。', async (s) => { await s.point(show(0), { ms: 900 }); await s.ring(show(0)) }],
      ],
    },
  ],
}
