import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { WORK, toSpeech } from './common.mjs'

// IPLoT の会社紹介・コンセプト動画と同じナレーター（Konoha）
const MODEL = process.env.GUIDE_TTS_MODEL ?? 'eleven_v4'
const VOICE = process.env.GUIDE_TTS_VOICE ?? 'T7yYq3WpB94yAuOXraRi'

/**
 * 動画1本ぶんの原稿をまとめて音声にし、手順ごとの開始・終了時刻を返す。
 * 短い文を1つずつ送ると声の調子が揺れるため、1本は1回で合成する。
 * 原稿と声が同じなら前回の結果を使う（再課金しない）。
 * audio は文の途中の長い間を詰めた音声、voiceStart・voiceEnd はその中で実際に声が鳴っている範囲。
 */
export async function narrate(id, texts) {
  const spoken = texts.map((text) => toSpeech(text))
  const hash = createHash('sha1').update(JSON.stringify([MODEL, VOICE, spoken])).digest('hex').slice(0, 10)
  const mp3 = join(WORK, 'audio', `${id}.${hash}.mp3`)
  const meta = join(WORK, 'audio', `${id}.${hash}.json`)
  if (existsSync(mp3) && existsSync(meta)) return tighten(mp3, withVoiceRange(mp3, JSON.parse(readFileSync(meta, 'utf8'))), texts)

  const key = process.env.ELEVENLABS_API_KEY
  if (!key) throw new Error('ELEVENLABS_API_KEY が必要です')
  const separator = '\n\n'
  const joined = spoken.join(separator)
  let charged = 0
  let segments, audio
  for (let take = 1; ; take += 1) {
    const body = await request(key, joined)
    charged += joined.length
    segments = split(id, body.alignment, spoken, separator)
    audio = body.audio_base64
    // まれに同じ言葉を繰り返したり、止まったりする。1文が不自然に長ければ録り直す
    const slow = segments.findIndex(({ start, end }, index) => end - start > spoken[index].length * 0.3 + 1.6)
    if (slow < 0) break
    if (take >= 3) throw new Error(`${id}: 読み上げが不自然に長いままです「${texts[slow]}」`)
    console.log(`${id}: 録り直します（${(segments[slow].end - segments[slow].start).toFixed(1)}秒「${texts[slow]}」）`)
  }
  writeFileSync(mp3, Buffer.from(audio, 'base64'))
  writeFileSync(meta, JSON.stringify(segments))
  return { ...tighten(mp3, withVoiceRange(mp3, segments), texts), charged }
}

/**
 * 長い動画の原稿を、章ごとに合成して1本につなぐ。
 * 章ごとに保存するので、台本を直したときは、直した章だけを作り直せばよい。
 */
export async function narrateChapters(id, chapters) {
  const parts = []
  for (const [index, texts] of chapters.entries()) parts.push(await narrate(`${id}-${index + 1}`, texts))
  let offset = 0
  const segments = parts.flatMap(({ audio, segments: list }) => {
    const moved = list.map((segment) => Object.fromEntries(Object.entries(segment).map(([key, time]) => [key, time + offset])))
    offset += decode(audio, WAV_RATE).length / WAV_RATE
    return moved
  })
  const audio = join(WORK, 'audio', `${id}.wav`)
  const pcm = Buffer.concat(parts.map((part) => { const samples = decode(part.audio, WAV_RATE); return Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength) }))
  writeWav(audio, pcm)
  return { audio, segments, charged: parts.reduce((sum, part) => sum + (part.charged ?? 0), 0) }
}

const RATE = 16000
const WAV_RATE = 44100

const writeWav = (file, pcm) => execFileSync(process.env.GUIDE_FFMPEG ?? 'ffmpeg', ['-y', '-v', 'error', '-f', 's16le', '-ar', String(WAV_RATE), '-ac', '1', '-i', '-', file], { input: pcm })

const decode = (file, rate) => {
  const pcm = execFileSync(process.env.GUIDE_FFMPEG ?? 'ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(rate), '-f', 's16le', '-'], { maxBuffer: 1 << 28 })
  return new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length >> 1)
}

/** 10ミリ秒ごとに、声が鳴っているか（約 -45dB より大きいか）と、途切れている範囲を返す。 */
function listen(samples, rate) {
  const step = rate / 100
  const loud = Array.from({ length: Math.floor(samples.length / step) }, (_, frame) => {
    let sum = 0
    for (let i = frame * step; i < (frame + 1) * step; i += 1) sum += samples[i] ** 2
    return Math.sqrt(sum / step) > 180
  })
  const silences = []
  for (let frame = 0, open = -1; frame <= loud.length; frame += 1) {
    const quiet = frame < loud.length && !loud[frame]
    if (quiet && open < 0) open = frame
    if (!quiet && open >= 0) {
      silences.push({ from: open, to: frame })
      open = -1
    }
  }
  return { loud, silences }
}

/**
 * 文ごとに、声が鳴り始める時刻と鳴り終わる時刻を足す。
 * ElevenLabs の時刻は、文の終わりが次の文の始まりと同じになる（間の無音が前の文に入る）。
 * 時刻そのものが少しずれることもある。そのまま余裕を足して切ると、文末が欠けたり、
 * 次の文の出だしが混ざったりして、つっかえて聞こえるため、音の途切れから求める。
 */
export function withVoiceRange(mp3, segments) {
  const { loud, silences } = listen(decode(mp3, RATE), RATE)
  const seconds = (frame) => frame / 100
  const frameAt = (time) => Math.max(0, Math.min(loud.length, Math.round(time * 100)))
  // 時刻データは 0.4 秒ほどずれることがある。文の境目の無音は長い（約1秒）ので、時刻にいちばん近い長い無音を選ぶ
  const gaps = segments.slice(1).map(({ start }) => {
    const at = frameAt(start)
    const distance = ({ from, to }) => Math.max(from - at, at - to, 0)
    const near = (least) => silences.filter((gap) => gap.to - gap.from >= least && distance(gap) <= 90).sort((a, b) => distance(a) - distance(b))[0]
    const gap = near(70) ?? near(30)
    if (!gap) throw new Error(`${mp3}: ${start.toFixed(2)}秒の近くに、文の切れ目の無音がありません`)
    return gap
  })
  if (gaps.some((gap, index) => index > 0 && gap.from <= gaps[index - 1].from)) throw new Error(`${mp3}: 文の切れ目が重なりました`)
  const first = loud.indexOf(true)
  const last = loud.lastIndexOf(true) + 1
  return segments.map((segment, index) => ({
    ...segment,
    voiceStart: seconds(index === 0 ? first : gaps[index - 1].to),
    voiceEnd: seconds(index === segments.length - 1 ? last : gaps[index].from),
  }))
}

const PAUSE = 40 // 読点・句点で止まる長さの上限（10ミリ秒単位）
const BREATH = 12 // それ以外で止まる長さの上限

/**
 * 文の途中の長い間を詰める。かぎかっこの前後などで 0.3 秒ほど止まり、ぶつ切りに聞こえるため。
 * 読点・句点の数だけ長い間を残し、ほかは短くする。文と文の間は変えない（動画の側で決める）。
 */
export function tighten(mp3, segments, texts) {
  const rate = WAV_RATE
  const samples = decode(mp3, rate)
  const { silences } = listen(samples, rate)
  const cuts = segments.flatMap(({ voiceStart, voiceEnd }, index) => {
    const marks = (texts[index].replace(/[。、]$/, '').match(/[、。：]/g) ?? []).length
    return silences
      .filter(({ from, to }) => from > voiceStart * 100 + 2 && to < voiceEnd * 100 - 2 && to - from > BREATH)
      .sort((a, b) => b.to - b.from - (a.to - a.from))
      .map(({ from, to }, order) => {
        const drop = Math.max(0, to - from - (order < marks ? PAUSE : BREATH))
        const middle = from + Math.floor((to - from - drop) / 2)
        return { from: middle, to: middle + drop }
      })
      .filter(({ from, to }) => to > from)
  }).sort((a, b) => a.from - b.from)

  const file = mp3.replace(/\.mp3$/, '.wav')
  const step = rate / 100
  const kept = []
  let at = 0
  for (const cut of cuts) {
    kept.push(samples.subarray(at, cut.from * step))
    at = cut.to * step
  }
  kept.push(samples.subarray(at))
  const pcm = Buffer.concat(kept.map((part) => Buffer.from(part.buffer, part.byteOffset, part.byteLength)))
  writeWav(file, pcm)

  const moved = (time) => time - cuts.reduce((sum, { from, to }) => sum + Math.max(0, Math.min(time * 100, to) - from), 0) / 100
  return {
    audio: file,
    segments: segments.map((segment) => Object.fromEntries(Object.entries(segment).map(([key, time]) => [key, moved(time)]))),
  }
}

async function request(key, text) {
  for (let attempt = 1; ; attempt += 1) {
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${VOICE}/with-timestamps?output_format=mp3_44100_128`,
      {
        method: 'POST',
        headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, model_id: MODEL, language_code: 'ja', voice_settings: { stability: 0.5, similarity_boost: 0.75 } }),
      },
    )
    if (response.ok) return response.json()
    const detail = (await response.text()).slice(0, 300)
    // 混雑だけ待って再試行する。認証・残高などは待っても直らない
    if (attempt >= 4 || (response.status !== 429 && response.status < 500)) throw new Error(`ElevenLabs ${response.status}: ${detail}`)
    await new Promise((done) => setTimeout(done, 4000 * attempt))
  }
}

/** 1文字ごとの時刻から、文ごとの開始・終了を取り出す。 */
function split(id, { characters, character_start_times_seconds: starts, character_end_times_seconds: ends }, spoken, separator) {
  if (characters.join('') !== spoken.join(separator)) throw new Error(`${id}: 時刻データが原稿と一致しません`)
  let cursor = 0
  return spoken.map((text) => {
    const first = cursor
    // Array.from でサロゲートペアも1文字として数える（alignment と同じ数え方）
    const last = first + Array.from(text).length - 1
    cursor = last + 1 + separator.length
    return { start: starts[first], end: ends[last] }
  })
}
