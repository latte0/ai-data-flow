// できたスライド・動画・PDF を、アプリの「ガイド」と「マニュアルを見る」に載せる。
//   cd backend && vercel env run -e production -- node ../docs/feature-guide/lib/publish.mjs
// 動画は大きいので git に入れず Vercel Blob（公開）へ置く。スライドと PDF は frontend/public/guide に置く。
// 動画の置き場所は中身のハッシュつきなので、作り直した動画だけが新しい URL になる。
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { features } from '../features/index.mjs'
import { OUT, ROOT, fileName } from './common.mjs'

const REPO = resolve(ROOT, '../..')
const PUBLIC = join(REPO, 'frontend/public/guide')
const DATA = join(REPO, 'frontend/src/components/manual/guide-media.json')
const PREFIX = 'guide/videos/'

const token = process.env.BLOB_READ_WRITE_TOKEN
if (!token) throw new Error('BLOB_READ_WRITE_TOKEN がありません。上の「vercel env run」で実行してください')
const require = createRequire(join(REPO, 'backend/package.json'))
const { put, list } = await import(pathToFileURL(require.resolve('@vercel/blob')).href)

const run = (command, args) => execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
const items = [
  { id: 'concept', no: 1, group: '全体', title: 'コンセプト', purpose: 'Brain Proが、何のための道具かを紹介します。', file: '01_コンセプト' },
  ...features.map((feature) => ({ id: feature.id, no: feature.no, group: feature.group, title: feature.title ?? feature.name, purpose: feature.purpose, file: fileName(feature) })),
].map((item) => ({ ...item, key: `${String(item.no).padStart(2, '0')}-${item.id}`, videoFile: join(OUT, 'videos', `${item.file}.mp4`) }))
const missing = items.filter((item) => !existsSync(item.videoFile)).map((item) => item.file)
if (missing.length) throw new Error(`動画がありません: ${missing.join(', ')}`)

// スライドと PDF。前の番号のファイルが残らないよう、毎回作り直す。
rmSync(PUBLIC, { recursive: true, force: true })
for (const dir of ['slides', 'thumbs']) mkdirSync(join(PUBLIC, dir), { recursive: true })
const slideFile = (item) => {
  // 「業務フロー（1）図を作る」のスライドは「27_業務フロー.png」。名前ではなく番号で探す。
  const [found] = run('find', [join(OUT, 'slides'), '-name', `${String(item.no).padStart(2, '0')}_*.png`]).split('\n').filter(Boolean)
  return found
}
let lastSlide
for (const item of items) {
  const source = slideFile(item)
  const thumb = join(PUBLIC, 'thumbs', `${item.key}.webp`)
  item.seconds = Math.round(Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', item.videoFile])))
  if (source) {
    lastSlide = `/guide/slides/${item.key}.webp`
    run('cwebp', ['-quiet', '-q', '82', source, '-o', join(PUBLIC, 'slides', `${item.key}.webp`)])
    run('cwebp', ['-quiet', '-q', '78', '-resize', '640', '0', source, '-o', thumb])
  } else {
    // 続きの動画は前の動画と同じスライドを使い、一覧の絵だけ動画の途中から取る。
    const frame = join(OUT, 'work', `${item.key}.png`)
    run('ffmpeg', ['-v', 'error', '-y', '-ss', String(item.seconds * 0.6), '-i', item.videoFile, '-frames:v', '1', frame])
    run('cwebp', ['-quiet', '-q', '78', '-resize', '640', '0', frame, '-o', thumb])
  }
  item.slide = lastSlide
  item.thumb = `/guide/thumbs/${item.key}.webp`
}
const documents = [
  { title: '操作スライド（PDF）', from: 'BrainPro_操作スライド.pdf', to: 'brain-pro-slides.pdf' },
  { title: 'パンフレット（PDF）', from: 'pamphlet/BrainPro_パンフレット.pdf', to: 'brain-pro-pamphlet.pdf' },
  { title: 'パンフレット・見開き（PDF）', from: 'pamphlet/BrainPro_パンフレット_見開き.pdf', to: 'brain-pro-pamphlet-spread.pdf' },
].map(({ title, from, to }) => {
  copyFileSync(join(OUT, from), join(PUBLIC, to))
  return { title, url: `/guide/${to}` }
})

// 動画。同じ中身がもう置いてあれば送らない。
const stored = new Map()
for (let cursor; ;) {
  const page = await list({ prefix: PREFIX, cursor, token })
  for (const blob of page.blobs) stored.set(blob.pathname, blob)
  if (!page.hasMore) break
  cursor = page.cursor
}
let sent = 0
for (const item of items) {
  const bytes = readFileSync(item.videoFile)
  const pathname = `${PREFIX}${item.key}-${createHash('sha256').update(bytes).digest('hex').slice(0, 10)}.mp4`
  const known = stored.get(pathname)
  if (known?.size === bytes.length) item.video = known.url
  else {
    item.video = (await put(pathname, bytes, { access: 'public', token, contentType: 'video/mp4', addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 31536000, multipart: bytes.length > 8 * 1024 * 1024 })).url
    sent += 1
    console.log(`${item.key} ${(bytes.length / 1048576).toFixed(1)}MB`)
  }
}

const pick = ({ id, no, group, title, purpose, seconds, video, slide, thumb }) => ({ id, no, group, title, purpose, seconds, video, slide, thumb })
writeFileSync(DATA, `${JSON.stringify({ items: items.map(pick), documents }, null, 2)}\n`)
console.log(`動画${items.length}本（送ったのは${sent}本）/ 一覧 ${DATA}`)
