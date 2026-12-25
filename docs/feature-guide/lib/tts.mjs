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
 */
export async function narrate(id, texts) {
  const spoken = texts.map((text) => toSpeech(text))
  const hash = createHash('sha1').update(JSON.stringify([MODEL, VOICE, spoken])).digest('hex').slice(0, 10)
  const mp3 = join(WORK, 'audio', `${id}.${hash}.mp3`)
  const meta = join(WORK, 'audio', `${id}.${hash}.json`)
  if (existsSync(mp3) && existsSync(meta)) return { mp3, segments: JSON.parse(readFileSync(meta, 'utf8')) }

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
    if (take >= 4) throw new Error(`${id}: 読み上げが不自然に長いままです「${texts[slow]}」`)
    console.log(`${id}: 録り直します（${(segments[slow].end - segments[slow].start).toFixed(1)}秒「${texts[slow]}」）`)
  }
  writeFileSync(mp3, Buffer.from(audio, 'base64'))
  writeFileSync(meta, JSON.stringify(segments))
  return { mp3, segments, charged }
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
