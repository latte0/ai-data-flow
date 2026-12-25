// 場面を1コマずつ撮る。 node render.mjs            … 動画の絵（out/work/concept/video.mp4）
//                       node render.mjs still 3,18 … その時刻の絵だけ
//                       node render.mjs poster …    … 点と線の脳の静止画（パンフレットとスライドで使う）
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { CHROME, WORK, loadPuppeteer } from '../lib/common.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const work = join(WORK, 'concept')
mkdirSync(work, { recursive: true })
const timings = JSON.parse(readFileSync(join(work, 'timings.json'), 'utf8'))
const html = readFileSync(join(here, 'scene.html'), 'utf8').replaceAll('SHOTS/', '../out/work/clean/').replaceAll('WORKDIR/', '../out/work/concept/')
writeFileSync(join(here, '.scene.build.html'), html)

// 同じブラウザの裏のタブは描画が止まるので、並行に撮るときはブラウザごと分ける
const browsers = []
const launch = () => loadPuppeteer().launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars', '--force-color-profile=srgb', '--allow-file-access-from-files'] })
async function open() {
  const browser = await launch()
  browsers.push(browser)
  const page = await browser.newPage()
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 })
  page.on('pageerror', (error) => console.error('エラー', error.message))
  await page.goto(pathToFileURL(join(here, '.scene.build.html')).href, { waitUntil: 'load' })
  await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((image) => image.decode().catch(() => { throw new Error(`読めない画像 ${image.src}`) }))) })
  return page
}
const shot = async (page, t, options) => { await page.evaluate((time) => window.seek(time), t); return page.screenshot(options) }

if (process.argv[2] === 'poster') {
  // node render.mjs poster <書き出し先> <幅> <高さ> <倍率> <x,y,大きさ,まとまり,濃さ> <秒>
  const page = await open()
  const [file, w, h, scale, look, t] = process.argv.slice(3)
  const url = await page.evaluate((...args) => window.poster(...args), Number(w), Number(h), Number(scale), look.split(',').map(Number), Number(t))
  writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'))
} else if (process.argv[2] === 'still') {
  const page = await open()
  for (const t of process.argv[3].split(',')) writeFileSync(join(work, `still-${t}.jpg`), await shot(page, Number(t), { type: 'jpeg', quality: 88 }))
} else {
  // 3つに分けて並行に撮り、つなげる
  const total = Math.round(timings.total * timings.fps)
  const parts = 3
  const files = await Promise.all(Array.from({ length: parts }, async (_, index) => {
    const from = Math.floor((total * index) / parts)
    const to = Math.floor((total * (index + 1)) / parts)
    const file = join(work, `part${index}.mp4`)
    const page = await open()
    const ffmpeg = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(timings.fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv420p', file], { stdio: ['pipe', 'inherit', 'inherit'] })
    for (let frame = from; frame < to; frame += 1) {
      const image = await shot(page, frame / timings.fps, { type: 'jpeg', quality: 96 })
      if (!ffmpeg.stdin.write(image)) await new Promise((next) => ffmpeg.stdin.once('drain', next))
    }
    ffmpeg.stdin.end()
    await new Promise((next) => ffmpeg.on('close', next))
    return file
  }))
  writeFileSync(join(work, 'parts.txt'), files.map((file) => `file '${file}'`).join('\n'))
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', join(work, 'parts.txt'), '-c', 'copy', join(work, 'video.mp4')])
  console.log(`${total}コマ`)
}
// 閉じる途中で止まることがあるので、待つのは5秒まで
await Promise.race([Promise.all(browsers.map((browser) => browser.close())), new Promise((next) => setTimeout(next, 5000))])
for (const browser of browsers) browser.process()?.kill('SIGKILL')
process.exit(0)
