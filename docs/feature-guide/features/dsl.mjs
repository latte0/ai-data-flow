/** 表示されている文字で探す。 */
export const t = (text, more) => ({ text, ...more })
/** ボタンの説明（title / aria-label）や入力欄の例文で探す。 */
export const l = (label, more) => ({ label, ...more })
/** CSS で探す。 */
export const c = (css, more) => ({ css, ...more })
/** 枠で囲むだけの操作。 */
export const ring = (target) => (s) => s.ring(target)
/** 開いている小さな画面。 */
export const dialog = c('[role="dialog"]')
/** 画面の中のボタン。文字がぴったり同じものだけ。 */
export const button = (text, more) => t(text, { exact: true, tag: 'main button', ...more })
/** 開いている小さな画面の中のボタン。 */
export const dialogButton = (text, more) => t(text, { exact: true, tag: '[role="dialog"] button', ...more })
/** 話に合わせて待つ。台本の確認では短くなる。 */
export const pause = (ms) => (s) => new Promise((done) => setTimeout(done, ms / s.speed))
/** 要点の一覧。points('題', [項目…]) で作り、show(何個目まで) を操作にする。 */
export const points = (title, items) => (shown) => (s) => s.board({ title, items, shown })
/** 案件の中の画面を、直接開く。 */
export const go = (path) => async (s, ctx) => { await s.open(ctx.base + path) }
