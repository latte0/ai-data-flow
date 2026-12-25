// 台本（script.json）を読み上げ、場面ごとの時刻（timings.js）・字幕・音声を作る。
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { OUT, WORK } from '../lib/common.mjs'
import { narrate } from '../lib/tts.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const script = JSON.parse(readFileSync(join(here, 'script.json'), 'utf8'))
const work = join(WORK, 'concept')
mkdirSync(work, { recursive: true })
const { mp3, segments, charged } = await narrate('concept', script.scenes.map((scene) => scene.text))

let at = 0
const scenes = script.scenes.map((scene, index) => {
  const { start, end } = segments[index]
  const lead = scene.lead ?? script.lead
  const from = at
  const voice = from + lead
  at = Math.round((voice + (end - start) + (scene.tail ?? script.tail)) * script.fps) / script.fps
  return { id: scene.id, start: from, voice, voiceEnd: voice + end - start, end: at, cut: [start, end] }
})
const timings = { fps: script.fps, total: at, scenes }
writeFileSync(join(work, 'timings.js'), `window.TIMINGS = ${JSON.stringify(timings)}\n`)
writeFileSync(join(work, 'timings.json'), JSON.stringify(timings, null, 1))

// 1本の音声を場面ごとに切り、時刻どおりに並べ直す
const parts = scenes.map((scene, i) => {
  const delay = Math.round(scene.voice * 1000)
  return `[0:a]atrim=${Math.max(0, scene.cut[0] - 0.05).toFixed(3)}:${(scene.cut[1] + 0.2).toFixed(3)},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,adelay=${delay}|${delay}[a${i}]`
})
execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', mp3, '-filter_complex',
  `${parts.join(';')};${scenes.map((_, i) => `[a${i}]`).join('')}amix=inputs=${scenes.length}:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11,apad[a]`,
  '-map', '[a]', '-t', String(at), '-ar', '48000', '-ac', '1', join(work, 'voice.wav')])

const stamp = (t) => new Date(Math.round(t * 1000)).toISOString().slice(11, 23)
writeFileSync(join(OUT, 'subtitles', '01_コンセプト.ja.vtt'),
  `WEBVTT\n\n${scenes.map((scene, i) => `${stamp(scene.voice)} --> ${stamp(scene.voiceEnd + 0.3)}\n${script.scenes[i].text}`).join('\n\n')}\n`)
console.log(`${at.toFixed(1)}秒${charged ? ` / ${charged}文字` : ''}`)
for (const scene of scenes) console.log(scene.id, scene.start.toFixed(2), scene.voice.toFixed(2), scene.end.toFixed(2))
