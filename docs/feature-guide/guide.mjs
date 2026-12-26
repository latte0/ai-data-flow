// 操作ガイド（スライド・動画）を作る。使い方は README.md。
//   node guide.mjs check  [id…]   台本どおりに動くか確かめる（音声は作らない）
//   node guide.mjs pace   [id…]   録画と同じ速さで動かし、声より長くかかる操作を探す（音声は作らない）
//   node guide.mjs slides [id…]   機能ごとのスライド画像を作る
//   node guide.mjs record [id…]   ナレーションつきの操作動画を作る（ElevenLabs を使う）
//   node guide.mjs count  [id…]   ナレーションの文字数を数える
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { OUT, WORK, fileName, sleep, toSpeech } from './lib/common.mjs'
import { openStage } from './lib/stage.mjs'
import { context } from './lib/project.mjs'
import { narrateChapters } from './lib/tts.mjs'
import { recordVideo } from './lib/video.mjs'
import { buildSlide } from './lib/slide.mjs'
import { features } from './features/index.mjs'

const [command = 'check', ...ids] = process.argv.slice(2)
const unknown = ids.filter((id) => !features.some((feature) => feature.id === id))
if (unknown.length > 0) throw new Error(`台本がありません: ${unknown.join(', ')}`)
const targets = features.filter((feature) => (ids.length === 0 || ids.includes(feature.id))
  && (command === 'slides' ? feature.slide !== 'custom' : feature.chapters))

/** 1機能ぶんの動画の流れ。題字のあと、章ごとに扉を出してから進む。 */
function scenes(feature, ctx) {
  const total = feature.chapters.length
  return {
    before: async (stage) => {
      await stage.title(feature.group, feature.name, feature.about)
      await stage.open(feature.home ? feature.home(ctx) : ctx.base)
      await stage.moveTo(820, 470, 16)
    },
    steps: feature.chapters.flatMap((chapter, part) => chapter.video.map(([text, action], index) => ({
      text,
      chapter: index === 0 ? chapter.title : undefined,
      do: async (stage) => {
        await stage.ring(null)
        if (index === 0) {
          // 1章は題字のまま、2章からは扉を出し、その裏で画面を用意する
          if (part > 0) await stage.board({ step: `${part + 1} / ${total}`, title: chapter.title })
          await stage.parts(part, total)
          await sleep(500)
          await stage.look(null)
        }
        if (index === 1) {
          await stage.hideTitle()
          await stage.hideBoard()
        }
        await action?.(stage, ctx)
      },
    }))),
  }
}

if (command === 'count') {
  let total = 0
  const sizes = []
  for (const feature of targets) {
    const texts = scenes(feature, { base: '' }).steps.map((step) => step.text)
    const size = texts.map(toSpeech).join('\n\n').length
    total += size
    sizes.push(`${feature.id} ${size}（${feature.chapters.length}章）`)
    const long = texts.filter((text) => text.length > 58)
    if (long.length > 0) console.log(`字幕が長い ${feature.id}:`, long)
  }
  console.log(sizes.join('\n'))
  console.log(`${targets.length}本 / ${total}文字`)
  process.exit(0)
}

for (const dir of ['slides', 'videos', 'subtitles']) mkdirSync(join(OUT, dir), { recursive: true })
for (const dir of ['raw', 'audio', 'check', 'shots']) mkdirSync(join(WORK, dir), { recursive: true })

const stage = await openStage({ slide: command === 'slides' })
await stage.login()
const ctx = await context(stage)
let failed = 0
for (const feature of targets) {
  stage.problems.length = 0
  try {
    if (command === 'slides') await buildSlide(stage, feature, ctx)
    else {
      const { before, steps } = scenes(feature, ctx)
      // その動画だけで使う見本データ
      await feature.prepare?.(ctx)
      if (command === 'record') {
        const narration = await narrateChapters(feature.id, feature.chapters.map((chapter) => chapter.video.map(([text]) => text)))
        await before(stage)
        const { total, cues } = await recordVideo(stage, fileName(feature), steps, narration)
        const marks = cues.flatMap((cue, index) => steps[index].chapter ? [`${Math.floor(cue.at / 60)}:${String(Math.floor(cue.at % 60)).padStart(2, '0')} ${steps[index].chapter}`] : [])
        // 動画の説明欄に貼る目次
        if (marks.length > 0) writeFileSync(join(OUT, 'subtitles', `${fileName(feature)}.chapters.txt`), `${marks.join('\n')}\n`)
        console.log(`${feature.id} ${total.toFixed(1)}秒${narration.charged ? ` / ${narration.charged}文字` : ''}`)
      } else if (command === 'pace') {
        await before(stage)
        let spoken = 0
        let waits = 0
        for (const [index, step] of steps.entries()) {
          const voice = toSpeech(step.text).length / 6.6
          const from = Date.now()
          await stage.caption(step.text)
          await step.do?.(stage)
          const took = (Date.now() - from) / 1000
          spoken += Math.max(voice, took) + 0.85
          if (took > voice + 0.3) { waits += took - voice; console.log(`  ${index} 操作${took.toFixed(1)}秒 声${voice.toFixed(1)}秒 ${step.text}`) }
          await sleep(Math.min(300, Math.max(0, (voice - took) * 1000)))
        }
        console.log(`  ${feature.id} できあがり 約${Math.floor(spoken / 60)}分${Math.round(spoken % 60)}秒 / 声より長い操作の合計 ${waits.toFixed(1)}秒`)
      } else {
        stage.speed = 6
        for (const file of readdirSync(join(WORK, 'check'))) if (file.startsWith(`${feature.id}-`) && /^\d+\.jpg$|^error\.jpg$/.test(file.slice(feature.id.length + 1))) rmSync(join(WORK, 'check', file))
        await before(stage)
        for (const [index, step] of steps.entries()) {
          await stage.caption(step.text)
          await step.do?.(stage)
          await sleep(500)
          if (index > 0) await stage.page.screenshot({ path: join(WORK, 'check', `${feature.id}-${String(index).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 70 })
        }
      }
    }
    const problems = [...new Set(stage.problems)].filter((item) => !item.includes('liveblocks') && !(feature.expected ?? []).some((known) => item.includes(known)))
    console.log(problems.length ? '△' : '○', feature.id, problems.join(' / '))
    if (problems.length > 0) failed += 1
  } catch (error) {
    failed += 1
    await stage.page.screenshot({ path: join(WORK, 'check', `${feature.id}-error.jpg`), type: 'jpeg', quality: 70 }).catch(() => {})
    console.log('×', feature.id, error.message.slice(0, 300))
  }
  // 次の動画に、枠・拡大・章の表示を残さない
  await stage.ring(null)
  await stage.look(null)
  await stage.hideBoard()
  await stage.parts(0, 0)
}
await stage.close()
process.exit(failed > 0 ? 1 : 0)
