import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { OUT, ROOT, fileName } from './common.mjs'

const FONTS = 'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&family=Shippori+Mincho+B1:wght@700&display=swap'
const esc = (text) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`)
const dataUri = (file) => `data:image/png;base64,${readFileSync(join(ROOT, 'assets', file)).toString('base64')}`

/** 左に目的と手順、右に画面。1280x720 を 2 倍の解像度で書き出す。 */
function html({ feature, shot, marks, page }) {
  const steps = feature.steps
    .map(([title, text], i) => `<li><b class="no">${i + 1}</b><div><h3>${esc(title)}</h3><p>${esc(text)}</p></div></li>`)
    .join('')
  const pins = marks
    .map((mark, i) => mark && `<i class="ring" style="left:${mark.x}%;top:${mark.y}%;width:${mark.w}%;height:${mark.h}%"></i><b class="no pin" style="left:${mark.px}%;top:${mark.py}%">${i + 1}</b>`)
    .filter(Boolean)
    .join('')
  const menu = feature.menu === null ? '' : `<div class="where">左メニュー「${esc(feature.menu ?? feature.name)}」から開きます</div>`
  return `<!doctype html><html lang="ja"><meta charset="utf-8"><link rel="stylesheet" href="${FONTS}"><style>
*{margin:0;box-sizing:border-box;list-style:none;font-style:normal}
h1,h3,p,.purpose{word-break:auto-phrase;text-wrap:pretty}
body{width:1280px;height:720px;overflow:hidden;background:#f6f5f1 url("${dataUri('bg-silk.png')}") center/cover;font-family:"Noto Sans JP","Hiragino Sans",sans-serif;color:#20242f;position:relative}
.left{position:absolute;left:48px;top:44px;width:386px;bottom:52px;display:flex;flex-direction:column}
.group{font-size:14px;font-weight:700;letter-spacing:.06em;color:#5a7a8c}
h1{margin-top:8px;font:700 ${Math.min(38, Math.floor(378 / feature.name.length))}px/1.3 "Shippori Mincho B1","Hiragino Mincho ProN",serif;color:#050f3e}
.purpose{margin-top:14px;padding:14px 16px;background:#050f3e;color:#fff;border-radius:6px;font-size:16.5px;line-height:1.7;font-weight:500}
ol{margin-top:22px;padding:0;display:flex;flex-direction:column;gap:19px}
li{display:flex;gap:13px}
h3{font-size:18px;line-height:1.45;color:#050f3e;font-weight:700}
li p{margin-top:3px;font-size:15px;line-height:1.65;color:#3b4252}
.no{flex:none;width:30px;height:30px;border-radius:50%;background:#e0572f;color:#fff;font-size:16px;line-height:30px;text-align:center;font-weight:700}
.where{margin-top:auto;white-space:nowrap;letter-spacing:-.01em;font-size:${(feature.menu ?? feature.name).length > 12 ? 13 : 14}px;color:#050f3e;font-weight:500;border-left:3px solid #5a7a8c;padding-left:10px}
.window{position:absolute;left:462px;top:44px;width:778px;border-radius:9px;background:#fff;box-shadow:0 18px 46px rgba(5,15,62,.2);border:1px solid #d5d9e3;overflow:hidden}
.bar{height:24px;background:#050f3e;display:flex;align-items:center;gap:6px;padding:0 11px}.bar i{width:8px;height:8px;border-radius:50%;background:rgba(255,255,255,.45)}
.screen{position:relative}.screen img{display:block;width:100%}
.ring{position:absolute;border:3px solid #e0572f;border-radius:6px;box-shadow:0 0 0 3px rgba(224,87,47,.16)}
.pin{position:absolute;margin:-24px 0 0 -24px;box-shadow:0 0 0 3px #fff,0 3px 9px rgba(5,15,62,.35)}
.foot{position:absolute;left:48px;right:40px;bottom:18px;display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#7a818f}
.foot img{height:15px;vertical-align:-3px;margin-right:9px}
</style><body>
<div class="left"><div class="group">${esc(feature.group)}</div><h1>${esc(feature.name)}</h1><div class="purpose">${esc(feature.purpose)}</div><ol>${steps}</ol>${menu}</div>
<div class="window"><div class="bar"><i></i><i></i><i></i></div><div class="screen"><img src="data:image/png;base64,${shot}">${pins}</div></div>
<div class="foot"><span><img src="${dataUri('logo.png')}">Brain Pro 操作ガイド</span><span>画面のデータは見本です${page ? `　${page}` : ''}</span></div>
</body></html>`
}

/** 画面を開いて撮り、手順の場所に番号をつけたスライドにする。 */
export async function buildSlide(stage, feature, ctx, page) {
  if (feature.slide?.before) await feature.slide.before(stage, ctx)
  else {
    await stage.open(ctx.base + feature.path)
    await stage.settle(700)
  }
  // 左のメニューは切り落として、画面の文字を大きく見せる
  const main = await stage.frame.evaluate(() => {
    for (const node of document.querySelectorAll('.fixed')) {
      if (/RAG用の概要を作る|RAG概要/.test(node.textContent ?? '')) node.style.visibility = 'hidden'
    }
    const menu = [...document.querySelectorAll('aside')].map((node) => node.getBoundingClientRect()).find((box) => box.left < 5 && box.height > innerHeight * 0.8)
    const x = Math.ceil(menu?.right ?? 0)
    return { x, y: 0, width: innerWidth - x, height: innerHeight }
  })
  const marks = []
  for (const [title, , target] of feature.steps) {
    if (!target) { marks.push(null); continue }
    const element = await stage.find(target)
    const seen = await element.boundingBox()
    const box = seen && seen.y + 12 <= main.height && seen.y >= 0 ? await stage.markBox(target, { scroll: false }) : seen
    if (!box || box.y + 12 > main.height || box.x + 12 > main.x + main.width || box.x + box.width < main.x) throw new Error(`「${title}」の場所がスライドの画面の外です`)
    const pad = 5
    const left = Math.max(main.x + 4, box.x - pad)
    const top = Math.max(4, box.y - pad)
    const right = Math.min(main.x + main.width - 4, box.x + box.width + pad)
    const bottom = Math.min(main.height - 4, box.y + box.height + pad)
    const percent = (value, size) => Math.round((value / size) * 10000) / 100
    marks.push({
      x: percent(left - main.x, main.width), y: percent(top, main.height),
      w: percent(right - left, main.width), h: percent(bottom - top, main.height),
      px: percent(Math.max(36, left - main.x), main.width), py: percent(Math.max(36, top), main.height),
    })
  }
  const shot = await stage.page.screenshot({ clip: main, encoding: 'base64' })
  const sheet = await stage.browser.newPage()
  try {
    await sheet.setViewport({ width: 1280, height: 720, deviceScaleFactor: 2 })
    await sheet.setContent(html({ feature, shot, marks, page }), { waitUntil: 'networkidle0' })
    await sheet.evaluate(() => document.fonts.ready)
    const over = await sheet.evaluate(() => {
      const left = document.querySelector('.left')
      const last = document.querySelector('.where') ?? document.querySelector('li:last-child')
      const list = document.querySelector('ol').getBoundingClientRect()
      return left.scrollHeight > left.clientHeight + 1 || (document.querySelector('.where') && list.bottom > last.getBoundingClientRect().top - 8)
    })
    if (over) throw new Error('スライドの文章がはみ出しています')
    await sheet.screenshot({ path: join(OUT, 'slides', `${fileName({ ...feature, title: undefined })}.png`) })
  } finally {
    await sheet.close()
    await stage.page.bringToFront()
  }
}
