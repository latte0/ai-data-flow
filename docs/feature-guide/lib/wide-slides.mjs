// 手で組む2枚のスライド（01_コンセプト / 02_全体の流れ）。 node lib/wide-slides.mjs
//   先に node lib/clean-shots.mjs で画面を撮っておく。
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { CHROME, OUT, ROOT, WORK, loadPuppeteer } from './common.mjs'

const asset = (file) => pathToFileURL(join(ROOT, 'assets', file)).href
const shot = (name) => pathToFileURL(join(WORK, 'clean', `${name}.png`)).href
const brain = join(WORK, 'clean', 'brain.jpg')
execFileSync('node', [join(ROOT, 'concept/render.mjs'), 'poster', brain, '560', '720', '3', '285,350,235,1,1', '15.5'], { stdio: 'inherit' })

const css = `@import url('https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&family=Shippori+Mincho+B1:wght@700&display=swap');
*{margin:0;padding:0;box-sizing:border-box;list-style:none;font-style:normal}
body{width:1280px;height:720px;overflow:hidden;position:relative;background:#f6f5f1 url("${asset('bg-silk.png')}") center/cover;font-family:"Noto Sans JP",sans-serif;color:#20242f}
h1{font:700 40px/1.4 "Shippori Mincho B1",serif;color:#050f3e}h3{color:#050f3e;line-height:1.45}p{line-height:1.65;word-break:auto-phrase;text-wrap:pretty}
.group{font-size:14px;font-weight:700;letter-spacing:.06em;color:#5a7a8c}
.no{flex:none;width:32px;height:32px;border-radius:50%;background:#e0572f;color:#fff;font-size:17px;line-height:32px;text-align:center;font-weight:700}
.foot{position:absolute;left:48px;right:40px;bottom:18px;display:flex;justify-content:space-between;font-size:12px;color:#7a818f}.foot img{height:15px;vertical-align:-3px;margin-right:9px}`
const foot = (note = '') => `<div class="foot"><span><img src="${asset('logo.png')}">Brain Pro 操作ガイド</span><span>${note}</span></div>`

const concept = `<style>${css}
.brain{position:absolute;right:0;top:0;width:560px;height:720px}
.left{position:absolute;left:48px;top:44px;width:630px}
.purpose{margin-top:16px;padding:16px 20px;background:#050f3e;color:#fff;border-radius:6px;font-size:18px;font-weight:500}
ol{margin-top:26px;display:grid;gap:20px}li{display:flex;gap:16px}h3{font-size:20px}li p{margin-top:3px;font-size:16px;color:#3b4252}
.loop{position:absolute;left:48px;bottom:62px;display:flex;align-items:center;gap:9px}.loop span{padding:9px 14px;border-radius:6px;background:#fff;border:1px solid #c5cede;font-size:14.5px;font-weight:700;color:#050f3e}.loop i{width:0;height:0;border:6px solid transparent;border-left:9px solid #5a7a8c;margin-right:-6px}
h1{font-size:37px;white-space:nowrap}.loop span{font-size:14px;padding:9px 12px}
</style><img class="brain" src="${pathToFileURL(brain).href}">
<div class="left"><div class="group">コンセプト</div><h1>業務の情報を、つながった形で残す</h1>
<div class="purpose">業務フロー、システム、データ、課題、タスク、会議の記録を、1か所にひもづけて残します。</div>
<ol><li><b class="no">1</b><div><h3>全体を見渡せる</h3><p>1つの作業から、使う画面、関係する課題、直すためのタスクまでたどれます。</p></div></li>
<li><b class="no">2</b><div><h3>決めた理由が残る</h3><p>課題の原因、打ち手、会議の決定事項が残るので、担当者が替わっても確かめられます。</p></div></li>
<li><b class="no">3</b><div><h3>AIも同じ情報を使う</h3><p>ClaudeなどのAIが、MCPを通して同じ情報を読み書きします。</p></div></li></ol></div>
<div class="loop"><span>今の業務</span><i></i><span>あるべき姿との差</span><i></i><span>原因と打ち手</span><i></i><span>担当と日程</span><i></i><span>効果の数字</span></div>
${foot()}`

const flow = [
  ['目的を書く', '背景・目的', 'なぜ始めるのか、どうなれば成功かを決めます。', 'background'],
  ['今の業務を図にする', '業務フロー', '担当、作業、使う画面を矢印でつなぎます。', 'flow-asis'],
  ['あるべき姿を図にする', 'TOBE管理', 'なくす作業と、変える作業を決めます。', 'flow-tobe'],
  ['差を課題にする', 'GAP（課題）', '現状との差を、1件ずつ書き出します。', 'gap'],
  ['原因と打ち手を決める', '課題ツリー', '「なぜ」で掘り下げて、直し方を選びます。', 'tree'],
  ['順番を決める', 'ロードマップ', '3か月、1年、3年の列に分けます。', 'roadmap'],
  ['担当と日程を決める', 'WBS/ガント', 'タスクに分けて、横棒で日程を決めます。', 'gantt'],
  ['効果を確かめる', '業務KPI', '発注ミスの件数などの数字で確かめます。', 'kpi'],
]
const overview = `<style>${css}
.head{position:absolute;left:48px;top:34px;right:40px}h1{font-size:36px}.head p{font-size:16px;color:#3b4252;margin-top:2px}
.grid{position:absolute;left:48px;right:40px;top:158px;display:grid;grid-template-columns:repeat(4,1fr);gap:24px 30px}
.c{position:relative;background:#fff;border-radius:9px;border:1px solid #d5d9e3;box-shadow:0 10px 26px rgba(5,15,62,.12);height:226px}
.c .im{height:104px;overflow:hidden;border-radius:9px 9px 0 0;border-bottom:1px solid #e3e6ee}.c img{width:128%;margin-left:-2%;display:block}.c img.fig{width:100%;margin:2px 0 0}
.c .no{position:absolute;left:-10px;top:-10px;box-shadow:0 0 0 3px #fff,0 3px 9px rgba(5,15,62,.35)}
.c div.b{padding:10px 14px}h3{font-size:16.5px}.c p{font-size:13px;color:#3b4252;margin-top:2px;line-height:1.6}.c small{display:block;font-size:12px;color:#5a7a8c;font-weight:700;margin-top:3px}
.c:not(.end)::after{content:"";position:absolute;right:-22px;top:100px;border:8px solid transparent;border-left:11px solid #5a7a8c;border-right:0}
.base{position:absolute;left:48px;right:40px;bottom:48px}
</style><div class="head"><div class="group">全体</div><h1>全体の流れ</h1><p>左のメニューを上から順に使うと、現状の把握からタスクの管理まで進められます。</p></div>
<div class="grid">${flow.map(([title, menu, text, image], i) => `<div class="c${i % 4 === 3 ? ' end' : ''}"><div class="im"><img${/flow|tree/.test(image) ? ' class="fig"' : ''} src="${shot(image)}"></div><b class="no">${i + 1}</b><div class="b"><h3>${title}</h3><p>${text}</p><small>${menu}</small></div></div>`).join('')}</div>
${foot('画面のデータは見本です')}`

const browser = await loadPuppeteer().launch({ executablePath: CHROME, headless: true, args: ['--allow-file-access-from-files', '--force-color-profile=srgb'] })
for (const [name, body] of [['01_コンセプト', concept], ['02_全体の流れ', overview]]) {
  const file = join(WORK, 'clean', `${name}.html`)
  writeFileSync(file, `<!doctype html><html lang="ja"><meta charset="utf-8"><body>${body}</body></html>`)
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 2 })
  await page.goto(pathToFileURL(file).href, { waitUntil: 'networkidle0' })
  await page.evaluate(async () => { await document.fonts.ready; for (const image of document.images) if (!image.naturalWidth) throw new Error(`読めない画像 ${image.src}`) })
  const over = await page.evaluate(() => [...document.querySelectorAll('.c')].filter((node) => node.scrollHeight > node.clientHeight + 1).map((node) => node.textContent.slice(0, 20)))
  if (over.length) console.log('はみ出し', over)
  await page.screenshot({ path: join(OUT, 'slides', `${name}.png`) })
  console.log(name)
}
await browser.close()
