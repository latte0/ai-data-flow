/** 表示されている文字で探す。 */
export const t = (text, more) => ({ text, ...more })
/** ボタンの説明（title / aria-label）や入力欄の例文で探す。 */
export const l = (label, more) => ({ label, ...more })
/** CSS で探す。 */
export const c = (css, more) => ({ css, ...more })
/** 枠で囲むだけの操作。 */
export const ring = (target) => (s) => s.ring(target)
