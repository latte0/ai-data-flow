/** キャンバス上の配置（左上の座標） */
export interface Placed {
  positionX: number;
  positionY: number;
}

const COLS = 4;
const STEP_X = 280;
const STEP_Y = 200;

/**
 * 4列の格子を左上から見て、既にあるものと重ならない最初の場所を返す。
 * 1件ずつ追加しても、続けて呼べば格子状に並ぶ。
 */
export function nextFreeSlot(placed: Placed[]): Placed {
  for (let i = 0; ; i++) {
    const slot = {
      positionX: (i % COLS) * STEP_X,
      positionY: Math.floor(i / COLS) * STEP_Y,
    };
    const taken = placed.some(
      (p) =>
        Math.abs(p.positionX - slot.positionX) < STEP_X &&
        Math.abs(p.positionY - slot.positionY) < STEP_Y,
    );
    if (!taken) return slot;
  }
}

/** 縦に並べて足すときの Y 座標。いちばん下の要素の下（何も無ければ initial）。 */
export function nextFreeY(placed: Placed[], initial: number, step: number): number {
  return placed.reduce((y, p) => Math.max(y, p.positionY + step), initial);
}
