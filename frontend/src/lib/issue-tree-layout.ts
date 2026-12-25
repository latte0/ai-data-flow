export const TREE_NODE_WIDTH = 220;
/** 親カードの右端から子カードの左端まで。 */
export const TREE_COLUMN_GAP = 80;
/** カードの高さがまだ測れていないときの、1枚ぶんの縦の送り。 */
export const TREE_ROW_HEIGHT = 170;
/** 縦に並ぶカードの間隔。 */
const ROW_GAP = 24;

/**
 * 左→右に広がるツリーの配置。x = 深さ × 間隔、y は子のまとまりの中央。
 * カードの高さは文章の長さやボタンの数で変わるため、実際の高さ（heights）で縦の送りを決める。
 * spacing（既定 1）で全体の粗密を調整する。1 未満にしてもカードは重ねない。
 */
export function computeTreeLayout(
  rootId: string,
  childrenOf: Map<string, string[]>,
  heights: ReadonlyMap<string, number> = new Map(),
  spacing = 1,
): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();
  const heightOf = (id: string) => heights.get(id) ?? TREE_ROW_HEIGHT - ROW_GAP;
  const slotOf = (id: string) => heightOf(id) + ROW_GAP * spacing ** 2;

  const shift = (id: string, dy: number) => {
    const at = positions.get(id);
    if (at) at.y += dy;
    for (const child of childrenOf.get(id) ?? []) shift(child, dy);
  };

  /** 部分木を top から下へ置き、使い終わった下端を返す。 */
  const place = (id: string, depth: number, top: number): number => {
    const x = depth * (TREE_NODE_WIDTH + TREE_COLUMN_GAP * spacing ** 2);
    const children = childrenOf.get(id) ?? [];
    if (children.length === 0) {
      positions.set(id, { x, y: top });
      return top + slotOf(id);
    }
    let bottom = top;
    for (const child of children) bottom = place(child, depth + 1, bottom);
    const first = children[0];
    const last = children[children.length - 1];
    const middle =
      (positions.get(first)!.y + positions.get(last)!.y + heightOf(last)) / 2;
    let y = middle - heightOf(id) / 2;
    // 親のほうが子のまとまりより背が高いときは、子を下げて上端をそろえる
    if (y < top) {
      for (const child of children) shift(child, top - y);
      bottom += top - y;
      y = top;
    }
    positions.set(id, { x, y });
    return Math.max(bottom, y + slotOf(id));
  };

  place(rootId, 0, 0);
  return positions;
}
