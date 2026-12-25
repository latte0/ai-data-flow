// 操作ガイド（スライド・動画）を作る。使い方は README.md。
//   node guide.mjs check  [id…]   台本どおりに動くか確かめる（音声は作らない）
//   node guide.mjs slides [id…]   機能ごとのスライド画像を作る
//   node guide.mjs record [id…]   ナレーションつきの操作動画を作る（ElevenLabs を使う）
//   node guide.mjs count          ナレーションの文字数を数える
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { OUT, WORK, fileName, sleep, toSpeech } from './lib/common.mjs'
import { openStage } from './lib/stage.mjs'
import { context } from './lib/project.mjs'
import { narrate } from './lib/tts.mjs'
import { recordVideo } from './lib/video.mjs'
import { buildSlide } from './lib/slide.mjs'
import { features } from './features/index.mjs'

const [command = 'check', ...ids] = process.argv.slice(2)
const unknown = ids.filter((id) => !features.some((feature) => feature.id === id))
if (unknown.length > 0) throw new Error(`台本がありません: ${unknown.join(', ')}`)
const targets = features.filter((feature) => (ids.length === 0 || ids.includes(feature.id)) && !(command === 'slides' && (feature.slide === false || feature.slide === 'custom')))

/** 1機能ぶんの動画の流れ。題字 → メニューから開く → 操作。 */
function scenes(feature, ctx) {
  const home = feature.home ? feature.home(ctx) : ctx.base
  return {
    before: async (stage) => {
      await stage.title(feature.group, feature.title ?? feature.name, feature.purpose)
      await stage.open(home)
      await feature.before?.(stage, ctx)
      await stage.moveTo(820, 470, 16)
    },
    steps: [
      { text: `${feature.title ?? feature.name}の使い方です。` },
      { text: feature.purpose },
      ...(feature.menu === null ? [] : [{
        text: `左のメニューの「${feature.menu ?? feature.name}」を開きます。`,
        do: async (stage) => { await stage.hideTitle(); await stage.menu(feature.menu ?? feature.name) },
      }]),
      ...feature.video.map(([text, action], index) => ({
        text,
        do: async (stage) => {
          if (index === 0) await stage.hideTitle()
          await stage.ring(null)
          await action?.(stage, ctx)
        },
      })),
    ],
  }
}

if (command === 'count') {
  let total = 0
  for (const feature of targets) {
    const texts = scenes(feature, { base: '' }).steps.map((step) => step.text)
    const size = texts.map(toSpeech).join('\n\n').length
    total += size
    const long = texts.filter((text) => text.length > 58)
    if (long.length > 0) console.log(`字幕が長い ${feature.id}:`, long)
  }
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
      if (command === 'record') {
        const narration = await narrate(feature.id, steps.map((step) => step.text))
        await before(stage)
        const { total } = await recordVideo(stage, fileName(feature), steps, narration)
        console.log(`${feature.id} ${total.toFixed(1)}秒${narration.charged ? ` / ${narration.charged}文字` : ''}`)
      } else {
        stage.speed = 6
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
  await stage.ring(null)
}
await stage.close()
process.exit(failed > 0 ? 1 : 0)
