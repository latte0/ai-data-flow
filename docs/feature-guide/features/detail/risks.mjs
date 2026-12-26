import { c, go, l, pause, points, t } from '../dsl.mjs'

const path = '/risk-management'
const field = (text) => c(`.fixed.inset-0 [placeholder^="${text}"]`)
const choice = (nth) => c('.fixed.inset-0 select', { nth })
const inside = (text, more) => t(text, { tag: '.fixed.inset-0 button', ...more })
const event = (text) => t(text, { tag: 'main table td', nth: 0 })
const mark = (p, i) => l(`確率${p} × 影響${i}（`)
const map = t('確率×影響マトリクス', { nth: 0 })
/** 一覧の上にある、ライフサイクルの絞り込み。 */
const stage = c('main select', { nth: -1 })

const uses = points('リスクマネジメントを使う場面', ['計画を立てるとき、心配ごとを出し合う', '限られた時間で、何から備えるかを決める', '定例会議で、状況の変化を確かめる'])
const tips = points('うまく使うコツ', ['「何が起きて、何に困るか」を書く', '1つのリスクに、担当を1人決める', '2週間に1回は、点数を見直す'])

const risk = '発注担当の佐藤さんが休むと、発注できる人がいなくなり、欠品が出る'

/** 下の一覧から、リスクを開く。 */
const openRisk = async (s, text) => { await s.click(event(text), { ms: 500 }); await s.settle(200) }

export default {
  purpose: '起こりそうな困りごとを先に書き出し、点数を付けて、備え方と担当を決めます。',
  chapters: [
    {
      title: 'リスクマネジメントでできること',
      video: [
        ['リスクマネジメントの使い方を、くわしく説明します。', go(path)],
        ['リスクとは、まだ起きていないけれど、起きると困ることです。', async (s) => { await s.point(event('基幹システムの在庫テーブル'), { ms: 550 }) }],
        ['たとえば、必要な資料が届かず、設計が遅れる、といった心配ごとです。', async (s) => { await s.ring(event('基幹システムの在庫テーブル')) }],
        ['先に書き出して備えておくと、起きたときに、あわてずに動きやすくなります。', async (s) => { await s.trace([event('基幹システムの在庫テーブル'), event('商品マスタの重複')], { ms: 500, stay: 900 }) }],
        ['使う場面は、大きく3つあります。', uses(0)],
        ['1つめは、計画を立てるとき、みんなで心配ごとを出し合う場面です。', uses(1)],
        ['2つめは、限られた時間で、何から備えるかを決めるときです。', uses(2)],
        ['3つめは、定例会議で、状況が変わっていないかを確かめるときです。', uses(3)],
      ],
    },
    {
      title: '画面の読み方',
      video: [
        ['まず、画面の開き方と、読み方を、順に見ていきましょう。', async (s, ctx) => { await s.open(ctx.base); await s.settle(500) }],
        ['左のメニューの「推進」の中にある、「リスクマネジメント」を開きます。', async (s) => { await s.menu('リスクマネジメント') }],
        ['いちばん上の数字は、急ぐ度合いごとの、リスクの件数です。', async (s) => { await s.ring(t('優先度 高', { nth: 0 })) }],
        ['色の付いた表は、起こりやすさと、起きたときの影響で、分けたものです。', async (s) => { await s.ring(map); await pause(1500)(s); await s.trace([mark(1, 1), mark(5, 5)], { ms: 550, stay: 300 }) }],
        ['マスの数字は、そこに当てはまるリスクの件数です。', async (s) => { await s.look(mark(4, 4), 1.6); await s.ring(mark(4, 4)) }],
        ['赤いマスほど、先に備えたいものです。', async (s) => { await s.trace([mark(4, 4), mark(5, 5)], { ms: 500, stay: 400 }) }],
        ['マスを押すと、下の一覧が、そのリスクだけになります。もう一度押すと戻ります。', async (s) => { await s.look(null); await s.click(mark(4, 4), { ms: 450 }); await pause(2000)(s); await s.click(mark(4, 4), { ms: 300 }) }],
        ['一覧の点数は、起こりやすさと影響を、かけ算したものです。', async (s) => { await s.point(t('4×4=16', { nth: 0 }), { ms: 500 }); await s.look(t('4×4=16', { nth: 0 }), 1.6); await s.ring(t('4×4=16', { nth: 0 })) }],
      ],
    },
    {
      title: 'リスクを書く',
      video: [
        ['リスクを加えてみましょう。発注を1人に任せている心配を、例にします。', go(path)],
        ['「行を追加」を押します。', async (s) => { await s.click(t('行を追加', { tag: 'main button', nth: 0 }), { ms: 500 }) }],
        ['「事象内容」には、何が起きて、何に困るのかを、続けて書きます。', async (s) => { await s.fill(field('どんなリスク'), risk, 60) }],
        ['「人手不足」とだけ書くと、何に備えればよいのかが分かりません。', async (s) => { await s.ring(field('どんなリスク')) }],
        ['「種別」では、技術や組織など、心配の種類を選びます。', async (s) => { await s.ring(null); await s.choose(choice(0), '組織') }],
        ['隣の「領域」は、調達や在庫など、どの仕事の話かを表します。', async (s) => { await s.ring(choice(1)) }],
        ['「リスクオーナー」は、変化に気を配る人です。今回は、田中さんにします。', async (s) => { await s.ring(null); await s.choose(choice(2), '田中 誠') }],
        ['担当を決めておかないと、誰も見ていないうちに、状況が変わってしまいます。', async (s) => { await s.ring(choice(2)) }],
      ],
    },
    {
      title: '点数を付ける',
      video: [
        ['次に、起こりやすさと影響を、1から5で選びます。', async (s) => { await s.look(choice(4), 1.5, { at: [1.5, 0.5] }) }],
        ['休みは、年に何度かありそうなので、起こりやすさは「3」にします。', async (s) => { await s.choose(choice(4), '3') }],
        ['欠品は、お店にも迷惑がかかるので、影響は「4」です。', async (s) => { await s.choose(choice(5), '4') }],
        ['点数は、自動で計算されます。今回は12点で、黄色になりました。', async (s) => { await s.ring(t('3×4=12', { tag: '.fixed.inset-0 span' })) }],
        ['「5」は、起きたら計画が止まるくらい、と先に決めておくと、付け方がそろいます。', async (s) => { await s.ring(choice(5)) }],
        ['1点の差に悩むより、ほかのリスクとくらべて、上か下かで決めると早いです。', async (s) => { await s.trace([choice(4), choice(5), t('3×4=12', { tag: '.fixed.inset-0 span' })], { ms: 450, stay: 700 }) }],
      ],
    },
    {
      title: '備え方を決める',
      video: [
        ['続けて、「対応戦略」で、備え方を選びます。', async (s) => { await s.look(choice(6), 1.5); await s.ring(choice(6)) }],
        ['起きないように、やり方を変えるのが「回避」。', async (s) => { await s.ring(null); await s.choose(choice(6), '回避') }],
        ['保険や外部の会社に任せるのが「転嫁」。起きにくくするのが「軽減」です。', async (s) => { await s.choose(choice(6), '転嫁'); await pause(2000)(s); await s.choose(choice(6), '軽減') }],
        ['小さなものは、「受容」を選び、起きたら受け止めると決める手もあります。', async (s) => { await s.choose(choice(6), '受容') }],
        ['今回は「軽減」です。「対応計画」に、具体的にやることを書きます。', async (s) => { await s.choose(choice(6), '軽減'); await s.fill(field('戦略を具体化した'), '発注の手順書をつくり、2人めの担当を決めて練習する。', 40); await s.look(null) }],
        ['左下には、それでも起きてしまったときの、代わりの手を書きます。', async (s) => { await s.fill(field('顕在化したときの'), '前月の数量をもとに、田中さんが発注する。', 60); await s.look(field('顕在化したときの'), 1.5, { at: [1, 0.5] }) }],
        ['「トリガー条件」は、その手に切り替える合図です。', async (s) => { await s.fill(field('発動を判断'), '担当が2日続けて休んだとき', 70) }],
        ['合図まで決めておくと、いざというときに、迷う時間を減らせます。', async (s) => { await s.ring(field('発動を判断')) }],
        ['書き終わったら、右下の「保存」を押しましょう。', async (s) => { await s.look(null); await s.click(inside('保存', { exact: true }), { ms: 400 }); await s.settle(200) }],
      ],
    },
    {
      title: '作業に落とし込む',
      video: [
        ['計画を書いただけでは、備えは進みません。作業として、一覧に入れます。', go(path)],
        ['今のリスクを、もう一度開きます。', async (s) => { await openRisk(s, '発注担当の佐藤さん') }],
        ['下にある「対応タスク作成」を押します。', async (s) => { await s.point(inside('対応タスク作成'), { ms: 450 }); await s.ring(inside('対応タスク作成')); await pause(200)(s); await s.ring(null); await s.click(inside('対応タスク作成'), { ms: 200 }); await s.settle(300) }],
        ['さきほどの計画が、説明に入ったタスクができました。', async (s) => { await s.ring(t('[リスク対応]', { tag: '.fixed.inset-0 a', nth: 0 })) }],
        ['タスクの画面からも、どのリスクのための作業かを、たどれます。', async (s) => { await s.point(t('[リスク対応]', { tag: '.fixed.inset-0 a', nth: 0 }), { ms: 450 }) }],
        ['担当と期限は、タスク管理の画面で入れてください。', async (s) => { await s.look(t('[リスク対応]', { tag: '.fixed.inset-0 a', nth: 0 }), 1.5); await s.ring(t('[リスク対応]', { tag: '.fixed.inset-0 a', nth: 0 })) }],
      ],
    },
    {
      title: '定期的に見直す',
      video: [
        ['リスクは、書いて終わりにせず、定例会議で見直します。', go(path)],
        ['「ライフサイクル」は、今どの段階かを表します。', async (s) => { await s.point(stage, { ms: 450 }); await s.ring(stage) }],
        ['会議では「対応中」で絞り込むと、話すことがまとまります。', async (s) => { await s.ring(null); await s.choose(stage, '対応中'); await s.settle(200) }],
        ['備えが進んだら、起こりやすさの数字を下げます。点数が下がれば、効いている印です。', async (s) => { await s.trace([event('基幹システムの在庫テーブル'), t('4×4=16', { nth: 0, tag: 'main table span' })], { ms: 550, stay: 900 }) }],
        ['本当に起きてしまったら「顕在化」、心配が無くなったら「終結」に変えます。', async (s) => { await openRisk(s, '基幹システムの在庫テーブル'); await s.point(choice(7), { ms: 400 }); await s.ring(choice(7)) }],
        ['行を消すと、経緯も見られなくなります。終わったものは「終結」で残しましょう。', async (s) => { await s.ring(null); await s.click(inside('キャンセル'), { ms: 450 }); await pause(700)(s); await s.ring(l('このリスクを削除', { nth: 0 })) }],
      ],
    },
    {
      title: 'うまく使うコツ',
      video: [
        ['最後に、うまく使うコツを3つ紹介します。', null],
        ['1つめは、「何が起きて、何に困るか」まで書くこと。', async (s) => { await tips(0)(s); await tips(1)(s) }],
        ['2つめは、1つのリスクに、担当を1人決めること。', tips(2)],
        ['3つめは、2週間に1回は、点数を見直すこと。', tips(3)],
        ['うまくいきそうな話は、「リスク種別」を「好機」にすると、同じ画面で追えます。', async (s, ctx) => { await s.open(ctx.base + path); await s.hideBoard(); await s.ring(event('需要予測の精度')) }],
        ['リスクマネジメントの説明は、以上です。まずは、心配ごとを3つ書いてみてください。', async (s) => { await s.point(t('行を追加', { tag: 'main button', nth: 0 }), { ms: 450 }); await s.ring(t('行を追加', { tag: 'main button', nth: 0 })) }],
      ],
    },
  ],
}
