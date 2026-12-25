// コンセプト動画・全体スライド・パンフレットに使う、印のない画面を撮る。
//   node lib/clean-shots.mjs   → out/work/clean/<名前>.png
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { WORK } from './common.mjs'
import { context } from './project.mjs'
import { SLIDE_SIZE, openStage } from './stage.mjs'

const dir = join(WORK, 'clean')
mkdirSync(dir, { recursive: true })
const stage = await openStage({ slide: true })
await stage.login()
const ctx = await context(stage)
const canvas = '.react-flow'
const list = [
  ['flow-asis', `/flows/${ctx.asis}`, canvas], ['flow-tobe', `/flows/${ctx.tobe}`, canvas], ['tree', `/issue-trees/${ctx.tree}`, canvas],
  ['background', '/background'], ['gap', '/gap-items'], ['roadmap', '/roadmap'], ['gantt', '/tasks/gantt'], ['kpi', '/business-kpi'],
].filter(([name]) => process.argv.length < 3 || process.argv.includes(name))
for (const [name, path, selector] of list) {
  // 図は縮小されて表示されるので、細かく撮って文字をつぶさない
  await stage.page.setViewport({ ...SLIDE_SIZE, deviceScaleFactor: selector ? 4 : 3 })
  await stage.open(ctx.base + path)
  await stage.settle(1600)
  const area = await stage.frame.evaluate((target) => {
    const style = document.createElement('style')
    style.textContent = '.react-flow__minimap,.react-flow__controls,.react-flow__panel,.react-flow__attribution{display:none!important}'
    document.head.append(style)
    for (const node of document.querySelectorAll('.fixed')) if (/RAG用の概要|RAG概要/.test(node.textContent ?? '')) node.style.visibility = 'hidden'
    const menu = [...document.querySelectorAll('aside')].map((node) => node.getBoundingClientRect()).find((box) => box.left < 5 && box.height > innerHeight * 0.8)
    if (target) {
      const parts = [...document.querySelectorAll('.react-flow__node')].map((node) => node.getBoundingClientRect())
      const x = Math.max(0, Math.min(...parts.map((item) => item.left)) - 10), y = Math.max(0, Math.min(...parts.map((item) => item.top)) - 10)
      return { x, y, width: Math.max(...parts.map((item) => item.right)) + 10 - x, height: Math.max(...parts.map((item) => item.bottom)) + 10 - y }
    }
    const x = Math.ceil(menu?.right ?? 0)
    return { x, y: 0, width: innerWidth - x, height: innerHeight }
  }, selector)
  await stage.page.screenshot({ clip: area, path: join(dir, `${name}.png`) })
  console.log(name, area.width, area.height)
}
await stage.browser.close()
process.exit(0)
