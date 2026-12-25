// できたスライドと動画の一覧（out/index.html）と、スライドをまとめた PDF を作る。 node lib/catalog.mjs
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { features } from '../features/index.mjs'
import { OUT, fileName } from './common.mjs'

const esc = (text) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`)
const slides = readdirSync(join(OUT, 'slides')).filter((file) => file.endsWith('.png')).sort()
const slideOf = (no) => slides.find((file) => file.startsWith(`${String(no).padStart(2, '0')}_`))
const items = [{ no: 1, group: '全体', name: 'コンセプト', purpose: 'Brain Proが、何のための道具かを紹介します。', file: '01_コンセプト' }, ...features.map((feature) => ({ ...feature, name: feature.title ?? feature.name, file: fileName(feature) }))]
const missing = items.filter((item) => !existsSync(join(OUT, 'videos', `${item.file}.mp4`))).map((item) => item.file)
if (missing.length) throw new Error(`動画がありません: ${missing.join(', ')}`)

const groups = [...new Set(items.map((item) => item.group))]
let last
const card = (item) => {
  last = slideOf(item.no) ?? last // 続きの動画には、前の動画と同じスライドを出す
  return `<article><a href="slides/${encodeURIComponent(last)}"><img loading="lazy" src="slides/${encodeURIComponent(last)}" alt=""></a><h3>${esc(item.name)}</h3><p>${esc(item.purpose)}</p><a class="play" href="videos/${encodeURIComponent(item.file)}.mp4">動画を見る</a></article>`
}
writeFileSync(join(OUT, 'index.html'), `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Brain Pro 操作ガイド</title><style>
body{margin:0;font-family:"Hiragino Sans","Noto Sans JP",sans-serif;color:#1c2338;background:#f4f7fc}header{background:#050f3e;color:#fff;padding:38px 5vw}h1{margin:0;font-size:30px}header a{color:#8fd8ff;margin-right:22px}
main{padding:10px 5vw 60px}h2{margin:38px 0 14px;font-size:20px;color:#050f3e}.grid{display:grid;gap:22px;grid-template-columns:repeat(auto-fill,minmax(270px,1fr))}
article{background:#fff;border:1px solid #d6deec;border-radius:10px;overflow:hidden;display:flex;flex-direction:column}img{display:block;width:100%;aspect-ratio:16/9}h3{margin:14px 16px 4px;font-size:16px}p{margin:0 16px;font-size:13px;line-height:1.7;color:#4a556f}.play{margin:auto 16px 16px;padding-top:12px;color:#1c5ae0;font-weight:700;font-size:14px}
</style><header><h1>Brain Pro 操作ガイド</h1><p style="color:#cfe3ff;margin:10px 0 0">画像を押すとスライドが、「動画を見る」を押すと操作動画が開きます。　<a href="BrainPro_操作スライド.pdf">スライドをまとめたPDF</a><a href="pamphlet/BrainPro_パンフレット.pdf">パンフレット</a></p></header>
<main>${groups.map((group) => `<h2>${esc(group)}</h2><div class="grid">${items.filter((item) => item.group === group).map(card).join('')}</div>`).join('')}</main></html>`)

execFileSync('python3', ['-c', `
from PIL import Image
d = ${JSON.stringify(join(OUT, 'slides'))}
p = [Image.open(f'{d}/{n}').convert('RGB').resize((1920, 1080), Image.LANCZOS) for n in ${JSON.stringify(slides)}]
p[0].save(${JSON.stringify(join(OUT, 'BrainPro_操作スライド.pdf'))}, 'PDF', save_all=True, append_images=p[1:], resolution=144, quality=88)
`], { stdio: 'inherit' })
console.log(`スライド${slides.length}枚 / 動画${items.length}本`)
