// 画面を開いて確かめる道具。例: node look.mjs /tasks /dfd  （案件からの相対パス。先頭が // なら絶対パス）
import { join } from 'node:path'
import { WORK } from './lib/common.mjs'
import { openStage } from './lib/stage.mjs'
import { project } from './lib/project.mjs'

const stage = await openStage()
await stage.login()
const base = `/dashboard/projects/${await project(stage)}`
await stage.page.evaluate(() => window.studio.hideTitle())
for (const path of process.argv.slice(2)) {
  stage.problems.length = 0
  await stage.open(path.startsWith('//') ? path.slice(1) : base + path)
  await stage.settle(900)
  const file = join(WORK, 'shots', `look${path.replace(/[^\w-]+/g, '_')}.png`)
  await stage.page.screenshot({ path: file })
  const state = await stage.frame.evaluate(() => ({
    url: location.pathname + location.search,
    crashed: /Application error|Unhandled Runtime Error/.test(document.body.innerText),
    text: document.body.innerText.length,
  }))
  console.log(JSON.stringify({ path, ...state, problems: [...new Set(stage.problems)].filter((item) => !item.includes('liveblocks')) }))
}
await stage.close()
