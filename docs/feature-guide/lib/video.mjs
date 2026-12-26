import { execFile, spawn } from 'node:child_process'
import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { OUT, WORK, sleep } from './common.mjs'

const run = promisify(execFile)
const FFMPEG = process.env.GUIDE_FFMPEG ?? '/opt/homebrew/bin/ffmpeg'
const FPS = 30
const GAP = 0.85 // 文と文の間（秒）
const LEAD = 0.05 // 声の前に残す無音（秒）
const TAIL = 0.15 // 声の後に残す無音（秒）

/**
 * 原稿の各文に操作を合わせて録画し、音声・字幕つきの MP4 にする。
 * 操作が音声より長くかかった文は、次の文の開始を遅らせる（声と画面がずれない）。
 */
export async function recordVideo(stage, id, steps, narration) {
  const raw = join(WORK, 'raw', `${id}.mp4`)
  const recorder = await startRecorder(stage.page, raw)
  const now = () => (Date.now() - recorder.zero) / 1000
  await sleep(500)
  const cues = []
  for (const [index, step] of steps.entries()) {
    const segment = narration.segments[index]
    const length = segment.voiceEnd - segment.voiceStart
    await stage.caption(step.text)
    const at = now()
    if (step.do) await step.do(stage)
    const rest = length - (now() - at)
    // 操作が声よりずっと長いと、黙ったまま待つ時間になる
    if (rest < -1.5) console.log(`  操作が${(-rest).toFixed(1)}秒長い「${step.text}」`)
    if (rest > 0) await sleep(rest * 1000)
    cues.push({ at, length, end: now(), text: step.text, ...segment })
    await sleep(GAP * 1000)
  }
  await stage.ring(null)
  await sleep(900)
  const total = now()
  await recorder.stop()
  await mux(raw, id, cues, narration.audio, total)
  writeSubtitles(id, cues)
  return { total, cues }
}

/**
 * 画面の変化を受け取り、壁時計どおりの 30fps で書き出す。
 * 画面が止まっている間は最後の1枚を繰り返すので、録画の時刻と実時間が一致する。
 */
async function startRecorder(page, path) {
  const cdp = await page.createCDPSession()
  let latest = null
  cdp.on('Page.screencastFrame', (event) => {
    latest = Buffer.from(event.data, 'base64')
    void cdp.send('Page.screencastFrameAck', { sessionId: event.sessionId }).catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92 })
  while (!latest) await sleep(20)
  const ffmpeg = spawn(FFMPEG, [
    '-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-',
    '-vf', 'crop=1920:1080:0:0', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '14', '-pix_fmt', 'yuv420p', path,
  ], { stdio: ['pipe', 'inherit', 'inherit'] })
  const zero = Date.now()
  let written = 0
  const timer = setInterval(() => {
    const due = Math.floor(((Date.now() - zero) / 1000) * FPS)
    while (written < due) {
      ffmpeg.stdin.write(latest)
      written += 1
    }
  }, 1000 / FPS)
  return {
    zero,
    async stop() {
      clearInterval(timer)
      await cdp.send('Page.stopScreencast')
      await cdp.detach()
      ffmpeg.stdin.end()
      const code = await new Promise((done) => ffmpeg.on('close', done))
      if (code !== 0) throw new Error(`録画の書き出しに失敗しました（${code}）`)
    },
  }
}

async function mux(raw, id, cues, audio, total) {
  // 音声1本を文ごとに切り、録画で実際に始まった時刻へ置き直す
  const parts = cues.map((cue, index) => {
    const start = Math.max(0, cue.voiceStart - LEAD)
    const end = cue.voiceEnd + TAIL
    const delay = Math.round(cue.at * 1000)
    return `[1:a]atrim=${start.toFixed(3)}:${end.toFixed(3)},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st=${(end - start - 0.05).toFixed(3)}:d=0.05,adelay=${delay}|${delay}[a${index}]`
  })
  const mix = `${cues.map((_, index) => `[a${index}]`).join('')}amix=inputs=${cues.length}:normalize=0:dropout_transition=0,loudnorm=I=-16:TP=-1.5:LRA=11,apad[a]`
  const target = join(OUT, 'videos', `${id}.mp4`)
  await run(FFMPEG, [
    '-y', '-loglevel', 'error', '-i', raw, '-i', audio,
    '-filter_complex', `${parts.join(';')};${mix}`,
    '-map', '0:v', '-map', '[a]', '-t', total.toFixed(3),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-pix_fmt', 'yuv420p', '-r', String(FPS),
    '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-movflags', '+faststart', target,
  ])
  rmSync(raw)
}

function stamp(seconds) {
  const ms = Math.round(seconds * 1000)
  const part = (value, size = 2) => String(value).padStart(size, '0')
  return `${part(Math.floor(ms / 3_600_000))}:${part(Math.floor(ms / 60_000) % 60)}:${part(Math.floor(ms / 1000) % 60)}.${part(ms % 1000, 3)}`
}

function writeSubtitles(id, cues) {
  const body = cues.map((cue) => `${stamp(cue.at)} --> ${stamp(cue.at + cue.length + 0.2)}\n${cue.text}`)
  writeFileSync(join(OUT, 'subtitles', `${id}.ja.vtt`), `WEBVTT\n\n${body.join('\n\n')}\n`)
}
