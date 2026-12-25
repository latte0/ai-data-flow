// パンフレット（A4・8ページ）を作る。 node pamphlet/build.mjs
//   先に node lib/clean-shots.mjs で画面を撮っておく。
//   → out/pamphlet/BrainPro_パンフレット.pdf（1ページずつ）/ …_見開き.pdf（表紙・見開き3つ・裏表紙）
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { features } from '../features/index.mjs'
import { CHROME, OUT, WORK, loadPuppeteer } from '../lib/common.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const work = join(WORK, 'pamphlet')
const out = join(OUT, 'pamphlet')
for (const dir of [work, out]) mkdirSync(dir, { recursive: true })
const poster = (name, w, h, look, t) => {
  execFileSync('node', [join(here, '../concept/render.mjs'), 'poster', join(work, `${name}.jpg`), String(w), String(h), '3', look, String(t)], { stdio: 'inherit' })
}
if (!process.argv.includes('--keep')) {
  poster('cover', 794, 1123, '410,410,345,1,1', 15.5)
  poster('scatter', 794, 640, '397,320,270,0,.8', 5)
  poster('ai', 794, 1123, '560,860,560,1,.3', 22)
  poster('back', 794, 1123, '260,300,620,1,.24', 31)
}

const shot = (name) => `../out/work/clean/${name}.png`
const page = (no, cls, body) => `<section class="page ${no % 2 ? 'odd' : 'even'} p${no} ${cls}">${body}${no > 1 && no < 8 ? `<span class="no">${no}</span>` : ''}</section>`
const step = (n, title, text, name, top, extra = '', height = '300px') => `<div class="step" style="top:${top}px"><b class="n">${n}</b><div class="h"><h3>${title}</h3><p>${text}</p></div><div class="shot" style="height:${height}"><img src="${shot(name)}" style="${extra}"></div></div>`

// つながりの図
const nodes = { 業務: [339, 60, '発注書をFAXで送る'], 画面: [576, 170, '発注入力'], 課題: [576, 380, 'FAXと台帳に二重入力'], タスク: [339, 492, '発注書をデータで送る'], 会議: [102, 380, '第4回の決定事項'], データ: [102, 170, '発注明細'] }
const line = (a, b, on) => { const [x1, y1] = nodes[a], [x2, y2] = nodes[b]; return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${on ? '#1c62ff' : '#b9c9e6'}" stroke-width="${on ? 4 : 1.6}"/>` }
const graph = `<svg class="graph" viewBox="0 0 678 560">${[['業務', '課題'], ['データ', '画面'], ['会議', '業務'], ['データ', 'タスク'], ['会議', 'タスク'], ['会議', 'データ'], ['データ', '業務']].map(([a, b]) => line(a, b)).join('')}${[['業務', '画面'], ['画面', '課題'], ['課題', 'タスク']].map(([a, b]) => line(a, b, true)).join('')}
${Object.entries(nodes).map(([kind, [x, y, text]]) => { const w = Math.max(150, text.length * 14.5 + 36), on = ['業務', '画面', '課題', 'タスク'].includes(kind); return `<g><rect x="${x - w / 2}" y="${y - 36}" width="${w}" height="72" rx="11" fill="${on ? '#050f3e' : '#fff'}" stroke="${on ? '#1c62ff' : '#b9c9e6'}" stroke-width="1.6"/><text x="${x}" y="${y - 10}" text-anchor="middle" font-size="12.5" fill="${on ? '#8fd8ff' : '#5a6580'}">${kind}</text><text x="${x}" y="${y + 15}" text-anchor="middle" font-size="15" font-weight="700" fill="${on ? '#fff' : '#1c2338'}">${text}</text></g>` }).join('')}</svg>`

const about = {
  '背景・目的 / ナレッジ': ['背景とナレッジ', '目的と資料を残し、あとから言葉で探します。'],
  共通マスタ: ['共通の情報', '業務の分け方、担当、会議、用語をそろえます。'],
  現状把握: ['現状の把握', '今の業務を図と表にします。'],
  現状システム把握: ['システムの把握', '画面、データ、コードの関係を確かめます。'],
  課題: ['課題', '差を集め、原因と打ち手を決めます。'],
  設計: ['設計', 'あるべき姿、順番、要求を決めます。'],
  推進: ['推進', '担当、日程、リスクを管理します。'],
  設定: ['設定', 'AIの使い方と、見られる人を決めます。'],
}
const groups = Object.entries(about).map(([key, [name, text]]) => {
  const names = features.filter((feature) => feature.group === key && feature.slide !== false).map((feature) => feature.name)
  if (names.length === 0) throw new Error(`分類「${key}」の機能がありません`)
  return `<div class="g"><h3>${name}</h3><p>${text}</p><ul>${names.map((item) => `<li>${item}</li>`).join('')}</ul></div>`
}).join('')

const frags = [['チャット', '在庫、また合わないです', 52, 72, -4], ['Excel', '発注台帳_最新_修正2.xlsx', 452, 62, 3], ['会議', '「前回の件、どう決まった？」', 246, 178, -2], ['メール', 'Re: Re: 納期の確認', 556, 246, 5], ['担当者の記憶', '月末は多めに発注する', 62, 304, 4], ['FAX', '発注書 12枚', 416, 364, -5], ['共有フォルダ', '業務マニュアル（2019年版）', 112, 482, -3], ['付箋', '10万円以上は部長へ', 540, 508, 3]]

const html = `<!doctype html><html lang="ja"><meta charset="utf-8"><title>Brain Pro パンフレット</title><link rel="stylesheet" href="booklet.css"><body>
${page(1, 'dark cover', `<img class="full" src="../out/work/pamphlet/cover.jpg"><div class="shade"></div><div class="brand"><img src="../assets/logo.png">IPLoT</div>
<div class="t"><h1>Brain Pro</h1><p class="lead">業務の情報を、つながった形で残す</p><p class="what">業務改善・システム導入のためのプロジェクト管理システム</p></div>`)}
${page(2, '', `<div class="frags"><img class="full" src="../out/work/pamphlet/scatter.jpg">${frags.map(([kind, text, x, y, r]) => `<div style="left:${x}px;top:${y}px;transform:rotate(${r}deg)"><small>${kind}</small>${text}</div>`).join('')}</div>
<div class="txt"><h2>業務の情報は、<br>別々の場所に残っています</h2><ul class="probs">
<li><b>全体を見渡せない</b><p>今どうなっているかを答えるために、いくつもの資料を開きます。</p></li>
<li><b>理由をたどれない</b><p>担当者が替わると、なぜそう決めたのかを確かめられません。</p></li>
<li><b>AIに伝わらない</b><p>AIに相談するたびに、背景と経緯を最初から説明し直します。</p></li></ul></div>`)}
${page(3, '', `<div class="pad"><h2>Brain Proは、情報を<br>1つのつながりにまとめます</h2><p>業務、画面、データ、課題、会議、タスクを別々の資料にせず、互いにひもづけて残します。</p>${graph}
<div class="trace"><b>1つの作業から、関係するものをたどれます</b><p>「発注書をFAXで送る」作業から、使う画面、関係する課題、直すためのタスクまで順に開けます。</p></div></div>`)}
${page(4, 'steps', `<div class="pad"><h2>今の業務と、<br>あるべき姿の差を見つける</h2>
${step(1, '今の業務を図にする', '担当ごとの帯に作業を並べ、矢印でつなぎます。作業には、使う画面や帳票をひもづけられます。', 'flow-asis', 166, '', 'auto')}
${step(2, '差を課題にする', '現状とあるべき姿の業務フローを見比べ、差を課題として1件ずつ残します。', 'gap', 562, 'margin-top:-12.4%', '338px')}</div>`)}
${page(5, 'steps', `<div class="pad"><h2>原因から打ち手を決めて、<br>進める</h2>
${step(3, '原因まで掘り下げる', '課題を「なぜ」で分けていき、原因ごとに打ち手を決めます。', 'tree', 166, '', '290px')}
${step(4, '担当と日程を決める', '打ち手をタスクに分け、横棒で日程を決めます。効果は業務KPIで確かめます。', 'gantt', 616, 'margin-top:-13.2%', '290px')}</div>`)}
${page(6, '', `<div class="pad"><h2>業務の把握から推進まで、<br>1つで使えます</h2><div class="groups">${groups}</div></div>`)}
${page(7, 'dark', `<img class="full" src="../out/work/pamphlet/ai.jpg"><div class="pad"><h2>AIも、同じ情報を<br>読み書きします</h2><p>人が見る画面と、AIが使う情報は同じものです。背景を毎回説明し直さずに相談できます。</p>
<div class="link"><div class="box"><b>ClaudeなどのAI</b><div class="say">発注業務の課題を、優先度の高い順に教えて</div><div class="say">未対応の課題から、タスクを作って</div></div>
<div class="mid"><svg viewBox="0 0 104 26"><path d="M8 13H96M86 5l10 8-10 8" fill="none" stroke="#37bdf6" stroke-width="2.6"/></svg><span>MCP</span><svg viewBox="0 0 104 26"><path d="M96 13H8M18 5L8 13l10 8" fill="none" stroke="#37bdf6" stroke-width="2.6"/></svg></div>
<div class="box"><b>Brain Pro</b><ul><li>業務フロー・画面・データ</li><li>課題・原因・打ち手</li><li>タスク・日程・リスク</li><li>会議の決定事項</li></ul></div></div>
<ul class="ai"><li><b>AIから操作できる</b><p>MCPに対応したAIから、業務フロー、課題、タスク、議事録などを読み書きできます。APIも使えます。</p></li>
<li><b>画面の中で下書きを作る</b><p>文章から業務フローを、課題から原因の候補を、Excelからタスクを作ります。内容は人が確かめてから使います。</p></li>
<li><b>AIのモデルを選べる</b><p>機能ごとに、使うモデルと指示文を変えられます。使った量と費用も、機能ごとに確かめられます。</p></li>
<li><b>資料を言葉で探せる</b><p>会議の記録、チャット、Googleの資料を取り込み、まとめて探せます。</p></li></ul></div>`)}
${page(8, 'dark back', `<img class="full" src="../out/work/pamphlet/back.jpg"><div class="pad"><h2>1つの業務から<br>始められます</h2>
<ol class="start"><li><b>1</b><div><h3>業務を1つ選ぶ</h3><p>困っていることが多い業務を選び、プロジェクトを作ります。</p></div></li><li><b>2</b><div><h3>今の流れを図にする</h3><p>担当者に話を聞きながら、作業を順番に並べます。</p></div></li><li><b>3</b><div><h3>差を課題にして、担当を決める</h3><p>あるべき姿と比べ、直すことをタスクにします。</p></div></li></ol>
<div class="movie"><h3>使い方は、動画とスライドで確かめられます</h3><p>機能ごとの操作動画と、目的と手順を1枚にまとめたスライドがあります。お問い合わせください。</p></div>
<div class="contact"><img class="qr" src="qr.png"><div><h3>お問い合わせ</h3><dl><dt>製品ページ</dt><dd>www.iplot.jp/products/brain-pro</dd><dt>お問い合わせ</dt><dd>www.iplot.jp/contact</dd><dt>メール</dt><dd>info@iplot.jp</dd></dl><p class="note" style="margin-top:8px">画面は開発中のもので、変更される場合があります。画面のデータは見本です。</p></div></div>
<div class="addr"><span class="brand" style="font-size:14px"><img src="../assets/logo.png" style="height:18px">株式会社IPLoT</span><span>東京都渋谷区広尾 1-11-4 共立ビル 302号</span></div></div>`)}
</body></html>`
const file = join(here, '.booklet.build.html')
writeFileSync(file, html)

const browser = await loadPuppeteer().launch({ executablePath: CHROME, headless: true, args: ['--allow-file-access-from-files', '--force-color-profile=srgb'] })
const sheet = await browser.newPage()
await sheet.setViewport({ width: 794, height: 1123, deviceScaleFactor: 3 })
await sheet.goto(pathToFileURL(file).href, { waitUntil: 'networkidle0' })
await sheet.evaluate(async () => { await document.fonts.ready; for (const image of document.images) if (!image.naturalWidth) throw new Error(`読めない画像 ${image.src}`) })
const over = await sheet.evaluate(() => [...document.querySelectorAll('.page')].flatMap((node, index) => {
  const limit = node.getBoundingClientRect()
  return [...node.querySelectorAll('h1,h2,h3,p,li,.box,.contact,.trace,.groups')].filter((item) => { const box = item.getBoundingClientRect(); return box.bottom > limit.bottom - 8 || box.right > limit.right - 20 || (item.tagName !== 'H1' && item.scrollHeight > item.clientHeight + 6) }).map((item) => `${index + 1}ページ: ${item.textContent.trim().slice(0, 24)}`)
}))
if (over.length) console.log('はみ出し', over)
const pages = await sheet.$$('.page')
for (const [index, node] of pages.entries()) await node.screenshot({ path: join(work, `p${index + 1}.png`) })
await browser.close()
execFileSync('python3', ['-c', `
from PIL import Image
W, O = ${JSON.stringify(work)}, ${JSON.stringify(out)}
p = [Image.open(f'{W}/p{i}.png').convert('RGB').resize((2480, 3508), Image.LANCZOS) for i in range(1, 9)]
opt = dict(save_all=True, resolution=300, quality=90, subsampling=0)
p[0].save(f'{O}/BrainPro_パンフレット.pdf', 'PDF', append_images=p[1:], **opt)
def spread(a, b):
    s = Image.new('RGB', (4960, 3508)); s.paste(a, (0, 0)); s.paste(b, (2480, 0)); return s
s = [p[0], spread(p[1], p[2]), spread(p[3], p[4]), spread(p[5], p[6]), p[7]]
s[0].save(f'{O}/BrainPro_パンフレット_見開き.pdf', 'PDF', append_images=s[1:], **opt)
m = Image.new('RGB', (4 * 500, 2 * 708), '#777')
for i, x in enumerate(p): m.paste(x.resize((494, 699), Image.LANCZOS), ((i % 4) * 500 + 3, (i // 4) * 708 + 4))
m.save(f'{W}/sheet.jpg', quality=90)
`], { stdio: 'inherit' })
console.log('8ページ')
