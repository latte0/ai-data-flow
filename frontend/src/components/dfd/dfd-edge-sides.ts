/** DFD ノードの描画サイズ（自由配置のシード/保存と一致させる） */
export const NODE_W = 168;
export const NODE_H = 76;

export type Side = 'top' | 'right' | 'bottom' | 'left';

const isSide = (value: string | null | undefined): value is Side =>
  value === 'top' || value === 'right' || value === 'bottom' || value === 'left';

/**
 * 矢印をつなぐ辺を決める。保存された辺があればそれを使い、無い側はノードの位置関係から選ぶ。
 * （指定しないと React Flow は必ず最初のハンドル＝上辺につなぐ）
 */
export function edgeSides(
  saved: { sourceHandle?: string | null; targetHandle?: string | null },
  source: { positionX: number; positionY: number },
  target: { positionX: number; positionY: number },
): { source: Side; target: Side } {
  const dx = target.positionX - source.positionX;
  const dy = target.positionY - source.positionY;
  // ノードどうしの隙間が広い方向に線を通す
  const horizontal = Math.abs(dx) - NODE_W >= Math.abs(dy) - NODE_H;
  const [from, to]: [Side, Side] = horizontal
    ? dx >= 0
      ? ['right', 'left']
      : ['left', 'right']
    : dy >= 0
      ? ['bottom', 'top']
      : ['top', 'bottom'];
  return {
    source: isSide(saved.sourceHandle) ? saved.sourceHandle : from,
    target: isSide(saved.targetHandle) ? saved.targetHandle : to,
  };
}
