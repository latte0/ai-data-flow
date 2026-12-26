import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { API, APP, APP_API, CHROME, ROOT, WORK, loadPuppeteer, sleep } from './common.mjs'

const HOST = `${APP}/__studio`
export const DEMO_IMAGES = 'https://images.example.com/'
export const SIZE = { width: 1600, height: 900 }
/** スライドに載せる画面の大きさ。動画より小さくして、文字を読めるようにする。 */
export const SLIDE_SIZE = { width: 1290, height: 780 }

/**
 * 録画用の舞台。外側のページ（字幕・題字・カーソル）の中に、実際のアプリを iframe で開く。
 * 外側はアプリと同じオリジンとして返すので、アプリの画面が切り替わっても字幕やカーソルは残る。
 */
export async function openStage({ slide = false } = {}) {
  const puppeteer = loadPuppeteer()
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    // 画面取り込みは CSS ピクセルではなく実解像度で行われるため、ブラウザ自体の倍率を 1.2 にして 1920x1080 で撮る
    args: slide ? ['--lang=ja', '--hide-scrollbars', '--force-color-profile=srgb'] : ['--force-device-scale-factor=1.2', '--window-size=1600,900', '--hide-scrollbars', '--lang=ja', '--force-color-profile=srgb'],
    defaultViewport: slide ? { ...SLIDE_SIZE, deviceScaleFactor: 2 } : { ...SIZE, deviceScaleFactor: 0 },
  })
  const page = await browser.newPage()
  const silk = readFileSync(join(ROOT, 'assets/bg-silk.png')).toString('base64')
  const host = readFileSync(join(ROOT, 'lib/studio.html'), 'utf8').replace('SILK', `data:image/png;base64,${silk}`)
  await page.setRequestInterception(true)
  page.on('request', (request) => {
    if (request.url() === HOST) request.respond({ contentType: 'text/html; charset=utf-8', body: host })
    // 共同編集（Liveblocks）は手元に鍵が無い。403 を返すと再接続を繰り返さない
    else if (request.url().includes('/api/liveblocks/token')) request.respond({ status: 403, headers: { 'Access-Control-Allow-Origin': APP, 'Access-Control-Allow-Headers': '*' }, body: '{}' })
    // 撮影用の画面イメージ（demo-data.mjs が作る）は、外部に置かずにここで返す
    else if (request.url().startsWith(DEMO_IMAGES)) {
      const file = join(WORK, 'demo', new URL(request.url()).pathname.slice(1))
      if (existsSync(file)) request.respond({ contentType: 'image/png', body: readFileSync(file) })
      else request.respond({ status: 404 })
    } else if (API !== APP_API && request.url().startsWith(APP_API)) request.continue({ url: API + request.url().slice(APP_API.length) })
    else request.continue()
  })
  const problems = []
  const isApi = (url) => url.startsWith(API) || url.startsWith(APP_API)
  page.on('pageerror', (error) => problems.push(`例外: ${error.message}`))
  page.on('response', (response) => {
    if (isApi(response.url()) && response.status() >= 400) {
      problems.push(`${response.status()} ${response.request().method()} ${new URL(response.url()).pathname}`)
    }
  })
  page.on('requestfailed', (request) => {
    const reason = request.failure()?.errorText ?? ''
    // 画面の切り替えで中断された通信（ERR_ABORTED）は失敗ではない
    if (isApi(request.url()) && !reason.includes('ERR_ABORTED')) problems.push(`通信失敗 ${new URL(request.url()).pathname} ${reason}`)
  })
  page.on('dialog', (dialog) => void dialog.accept())
  await page.goto(HOST)
  if (slide) {
    const { width, height } = SLIDE_SIZE
    await page.addStyleTag({ content: `body{width:${width}px;height:${height}px}#app{inset:0;width:${width}px;height:${height}px}#caption,#cursor,#title{display:none!important}` })
  }
  return new Stage(browser, page, problems)
}

export class Stage {
  constructor(browser, page, problems) {
    this.browser = browser
    this.page = page
    this.problems = problems
    this.position = { x: 800, y: 420 }
    /** 画面をどこまで拡大して写しているか（look で変える）。 */
    this.view = { scale: 1, x: 0, y: 0 }
    /** 台本の確認では、カーソルの動きや文字入力を速くする（1 = 録画の速さ）。 */
    this.speed = 1
  }

  get frame() {
    const frame = this.page.frames().find((item) => item !== this.page.mainFrame() && item.url().startsWith(APP))
    if (!frame) throw new Error('アプリの画面が開いていません')
    return frame
  }

  async login() {
    const response = await fetch(`${API}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: process.env.GUIDE_EMAIL, password: process.env.GUIDE_PASSWORD }),
    })
    if (!response.ok) throw new Error(`ログインに失敗しました（${response.status}）`)
    const session = await response.json()
    this.token = session.accessToken
    await this.page.evaluate((data) => {
      localStorage.setItem('accessToken', data.accessToken)
      if (data.refreshToken) localStorage.setItem('refreshToken', data.refreshToken)
      if (data.user) localStorage.setItem('user', JSON.stringify(data.user))
    }, session)
  }

  async open(path) {
    await this.page.evaluate((url) => window.studio.open(url), `${APP}${path}`)
    // 開発サーバーは初回のコンパイルに時間がかかるので、中身が出るまで待つ
    const deadline = Date.now() + 45_000
    while (Date.now() < deadline) {
      const ready = await Promise.resolve()
        .then(() => this.frame.evaluate((expected) => location.pathname.startsWith(expected) && document.body.innerText.length > 80, path.split('?')[0]))
        .catch(() => false)
      if (ready) break
      await sleep(200)
    }
    await this.settle()
  }

  /** 通信と描画が落ち着くまで待つ。 */
  async settle(idle = 700) {
    await sleep(250)
    await this.page.waitForNetworkIdle({ idleTime: idle, timeout: 8000, concurrency: 1 }).catch(() => {})
    // 読み込み中の表示が残っていれば、消えるまで待つ（「実行中」の印は状態の表示なので待たない）
    const loading = () => this.frame.evaluate(() => [...document.querySelectorAll('.animate-spin')].some((node) => !node.parentElement?.textContent?.includes('実行中'))).catch(() => false)
    const deadline = Date.now() + 15_000
    while (Date.now() < deadline && (await loading())) await sleep(200)
    await sleep(250)
  }

  caption(text) {
    return this.page.evaluate((value) => window.studio.caption(value), text)
  }

  title(group, name, purpose) {
    return this.page.evaluate((...args) => window.studio.title(...args), group, name, purpose)
  }

  hideTitle() {
    return this.page.evaluate(() => window.studio.hideTitle())
  }

  /**
   * 要素を探す。文字列は CSS セレクタ、{ text } は表示文字、{ label } は aria-label / title / placeholder。
   * nth は見えている候補のうち何番目か（負数は後ろから）。
   */
  async find(target, { timeout = this.speed > 1 ? 3500 : 8000 } = {}) {
    const query = typeof target === 'string' ? { css: target } : target
    const deadline = Date.now() + timeout
    for (;;) {
      const handle = await this.frame
        .evaluateHandle((q) => {
          const visible = (node) => {
            const box = node.getBoundingClientRect()
            const style = getComputedStyle(node)
            return box.width > 1 && box.height > 1 && style.visibility !== 'hidden' && style.opacity !== '0'
          }
          const scope = q.within ? document.querySelector(q.within) : document
          if (!scope) return null
          let nodes
          if (q.css) nodes = [...scope.querySelectorAll(q.css)]
          else if (q.label) {
            nodes = [...scope.querySelectorAll('[aria-label],[title],[placeholder]')].filter((node) =>
              ['aria-label', 'title', 'placeholder'].some((name) => node.getAttribute(name)?.includes(q.label)))
          } else {
            const tags = q.tag ?? 'button,a,[role="tab"],[role="option"],[role="menuitem"],label,summary,th,td,span,p,h1,h2,h3,h4,li,div,text'
            const normalize = (value) => value.replace(/\s+/g, ' ').trim()
            nodes = [...scope.querySelectorAll(tags)].filter((node) => {
              const text = normalize(node.textContent ?? '')
              return q.exact ? text === q.text : text.includes(q.text)
            })
            // 同じ文字を含む入れ子は、いちばん内側だけ残す
            nodes = nodes.filter((node) => !nodes.some((other) => other !== node && node.contains(other)))
          }
          nodes = nodes.filter(visible)
          if (!q.css && !q.within && !/aside|nav/.test(q.tag ?? '')) {
            // 左のメニューや、開いているダイアログの後ろにある同じ文字を拾わない
            nodes = nodes.filter((node) => node.closest('main') || !node.closest('aside, nav'))
            const dialogs = [...document.querySelectorAll('[role="dialog"]')].filter(visible)
            const popups = '[role="dialog"],[role="listbox"],[role="menu"],[data-radix-popper-content-wrapper]'
            if (dialogs.length > 0) nodes = nodes.filter((node) => node.closest(popups))
          }
          return nodes.at(q.nth ?? 0) ?? null
        }, query)
        .catch(() => null)
      const element = handle?.asElement()
      if (element) return element
      if (Date.now() > deadline) throw new Error(`見つかりません: ${JSON.stringify(query)}`)
      await sleep(150)
    }
  }

  async has(target, timeout = 600) {
    return this.find(target, { timeout }).then(() => true, () => false)
  }

  async box(target) {
    const element = target?.boundingBox ? target : await this.find(target)
    await element.evaluate((node) => { node.scrollIntoViewIfNeeded?.(); document.scrollingElement.scrollLeft = 0 })
    // 拡大して写していると、外側のページまで横や縦にずれることがある
    await this.page.evaluate(() => window.scrollTo(0, 0))
    const box = await this.boxOf(element)
    if (!box) throw new Error(`位置が取れません: ${JSON.stringify(target)}`)
    return box
  }

  /** 要素の位置。拡大して写しているときは、拡大した後の位置に直す（puppeteer は iframe の拡大を考えない）。 */
  async boxOf(element) {
    const box = await element.boundingBox()
    if (!box || this.view.scale === 1) return box
    const { scale, x, y } = this.view
    const own = await element.evaluate((node) => { const { left, top, width, height } = node.getBoundingClientRect(); return { left, top, width, height } })
    return { x: own.left * scale + x, y: own.top * scale + y, width: own.width * scale, height: own.height * scale }
  }

  /** 要素のあたりを拡大して写す。null で元に戻す。at は要素のどこを画面の中央にするか。 */
  async look(target, scale = 1.7, { at = [0.5, 0.5] } = {}) {
    const next = { scale: 1, x: 0, y: 0 }
    if (target) {
      const box = await this.box(target)
      const { scale: now, x, y } = this.view
      const center = { x: (box.x + box.width * at[0] - x) / now, y: (box.y + box.height * at[1] - y) / now }
      const width = SIZE.width
      const height = SIZE.height - 60
      next.scale = scale
      next.x = Math.min(0, Math.max(width - width * scale, width / 2 - center.x * scale))
      next.y = Math.min(0, Math.max(height - height * scale, height / 2 - center.y * scale))
    }
    if (next.scale === this.view.scale && next.x === this.view.x && next.y === this.view.y) return
    await this.ring(null)
    await this.page.evaluate((view) => window.studio.camera(view), next)
    this.view = next
    await sleep(900)
  }

  /** 章の扉・要点の一覧を出す。shown 個目までを見せる。 */
  board(content) {
    return this.page.evaluate((value) => window.studio.board(value), content)
  }

  hideBoard() {
    return this.page.evaluate(() => window.studio.hideBoard())
  }

  parts(now, total) {
    return this.page.evaluate((...args) => window.studio.parts(...args), now, total)
  }

  /** カーソルで順にたどる（話しながら、図のどこの話かを示す）。 */
  async trace(targets, { ms = 700, stay = 350 } = {}) {
    for (const target of targets) {
      await this.point(target, { ms })
      await sleep(stay / this.speed)
    }
  }

  async moveTo(x, y, ms = 550) {
    const from = { ...this.position }
    const steps = Math.max(1, Math.round(ms / 16 / this.speed))
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps
      const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
      this.position = { x: from.x + (x - from.x) * eased, y: from.y + (y - from.y) * eased }
      await Promise.all([
        this.page.mouse.move(this.position.x, this.position.y),
        this.page.evaluate((px, py) => window.studio.cursor(px, py), this.position.x, this.position.y),
      ])
      await sleep(10)
    }
  }

  async point(target, { dx = 0.5, dy = 0.5, ms } = {}) {
    const box = await this.box(target)
    await this.moveTo(box.x + box.width * dx, box.y + box.height * dy, ms)
    return box
  }

  async click(target, options = {}) {
    await this.point(target, options)
    await this.clickHere(options)
  }

  /** いまカーソルがある所を押す。 */
  async clickHere(options = {}) {
    await this.page.evaluate((x, y) => window.studio.ripple(x, y), this.position.x, this.position.y)
    await this.page.mouse.click(this.position.x, this.position.y, {
      button: options.button ?? 'left',
      clickCount: options.count ?? 1,
    })
    await sleep(options.after ?? 350)
  }

  async type(text, delay = 55) {
    // 日本語は1文字ずつ確定した状態で入れる（IME の変換は再現しない）
    for (const char of text) {
      await this.page.keyboard.sendCharacter(char)
      await sleep(delay / this.speed)
    }
  }

  async fill(target, text, delay) {
    await this.click(target)
    await this.frame.evaluate(() => document.activeElement?.select?.())
    await this.type(text, delay)
  }

  /** 入力欄の文章の終わりに書き足す。 */
  async append(target, text, delay) {
    await this.click(target)
    await this.frame.evaluate(() => { const node = document.activeElement; const end = node?.value?.length; if (end !== undefined) node.setSelectionRange(end, end) })
    await this.type(text, delay)
  }

  /** select の選択肢を、表示されている文字で選ぶ。 */
  async choose(target, text) {
    await this.point(target)
    await this.page.evaluate((x, y) => window.studio.ripple(x, y), this.position.x, this.position.y)
    const element = await this.find(target)
    const value = await element.evaluate((node, label) => {
      const option = [...node.options].find((item) => item.text.includes(label))
      return option ? option.value : null
    }, text)
    if (value === null) throw new Error(`選択肢がありません: ${text}`)
    await element.select(value)
    await sleep(400)
  }

  /** 左のメニューを押して画面を開く。 */
  async menu(name) {
    const item = { text: name, exact: true, tag: 'aside a, aside button, nav a, nav button' }
    await this.ring(item)
    await sleep(700 / this.speed)
    await this.click(item)
    await this.ring(null)
    await this.settle(400)
  }

  /** 画面の何も無いところ（見出し）を押して、入力を確定する。 */
  async away() {
    await this.click('main h1', { ms: 350 })
  }

  press(key) {
    return this.page.keyboard.press(key)
  }

  /** 要素から要素（または距離 { by: [dx, dy] }）へドラッグする。 */
  async drag(from, to, { fromAt = [0.5, 0.5], startBy = [0, 0], toAt = [0.5, 0.5], ms = 900 } = {}) {
    const start = await this.box(from)
    const begin = { x: start.x + start.width * fromAt[0] + startBy[0], y: start.y + start.height * fromAt[1] + startBy[1] }
    let end
    if (to.by) end = { x: begin.x + to.by[0], y: begin.y + to.by[1] }
    else {
      const target = await this.box(to)
      end = { x: target.x + target.width * toAt[0], y: target.y + target.height * toAt[1] }
    }
    await this.moveTo(begin.x, begin.y)
    await this.page.mouse.down()
    await sleep(150)
    await this.moveTo(begin.x + (end.x - begin.x) * 0.1, begin.y + (end.y - begin.y) * 0.1, 160)
    await this.moveTo(end.x, end.y, ms)
    await sleep(200)
    await this.page.mouse.up()
    await sleep(300)
  }

  /** 業務フロー: 作業の端（top / right / bottom / left）の丸から、相手の丸まで矢印を引く。 */
  async connect(from, fromSide, to, toSide, { ms = 1200 } = {}) {
    // 分岐のひし形は枠の外まで広がるので、枠の端ではなく、丸の位置を使う
    const knob = async (target, side) => (await this.find(target)).$(`.react-flow__handle-${side}`)
    await this.point(from)
    await this.drag(await knob(from, fromSide), await knob(to, toSide), { ms })
  }

  /** 業務フロー: 矢印を押す。ratio は、線の始まりから終わりまでのどこを押すか（中央には「＋」がある）。 */
  async clickEdge(target, ratio = 0.25, options = {}) {
    const element = await this.find(target)
    const at = await element.evaluate((node, part) => {
      const path = node.querySelector('.react-flow__edge-path')
      const point = path.getPointAtLength(path.getTotalLength() * part).matrixTransform(path.getScreenCTM())
      return { x: point.x, y: point.y }
    }, ratio)
    const { scale, x, y } = this.view
    await this.moveTo(at.x * scale + x, at.y * scale + y)
    await this.clickHere(options)
  }

  async scroll(target, deltaY, ms = 700) {
    await this.point(target, { ms: 300 })
    const steps = Math.max(1, Math.round(ms / 30))
    for (let i = 0; i < steps; i += 1) {
      await this.page.mouse.wheel({ deltaY: deltaY / steps })
      await sleep(30)
    }
  }

  /** 枠で囲む範囲。見出しや段落は横いっぱいに広がっているので、文字のある範囲だけにする。 */
  async markBox(target, { scroll = true } = {}) {
    const element = await this.find(target)
    const box = scroll ? await this.box(element) : await this.boxOf(element)
    if (!target.text) return box
    const inner = await element.evaluate((node) => {
      if (node.closest('button, a, label, [role="tab"]') === node) return null
      const range = document.createRange()
      range.selectNodeContents(node)
      const text = range.getBoundingClientRect()
      const own = node.getBoundingClientRect()
      return text.width > 0 ? { dx: text.x - own.x, dy: text.y - own.y, width: text.width, height: text.height } : null
    })
    const { scale } = this.view
    return inner ? { x: box.x + inner.dx * scale, y: box.y + inner.dy * scale, width: inner.width * scale, height: inner.height * scale } : box
  }

  /** 要素を枠で囲んで注目させる。null で消す。 */
  async ring(target) {
    const box = target ? await this.markBox(target) : null
    await this.page.evaluate((value) => window.studio.ring(value), box && { ...box })
  }

  close() {
    return this.browser.close()
  }
}
