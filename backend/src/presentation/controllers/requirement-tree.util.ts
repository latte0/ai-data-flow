/** 並び順（order）の昇順に並んだ要求の行を、深さの制限なく children の入れ子にする。 */
export type RequirementTreeNode<T> = T & { children: RequirementTreeNode<T>[] };

export function buildRequirementTree<
  T extends { id: string; parentId: string | null },
>(rows: T[]): Map<string, RequirementTreeNode<T>> {
  const byId = new Map<string, RequirementTreeNode<T>>(
    rows.map((r) => [r.id, { ...r, children: [] }]),
  );
  for (const node of byId.values()) {
    if (node.parentId) byId.get(node.parentId)?.children.push(node);
  }
  return byId;
}

/**
 * 次の要求番号の数値部分（既存の REQ-xxx の最大値 + 1）。
 * 件数 + 1 だと、途中を削除した後に既存の番号と重なる。
 */
export function nextRequirementNumber(codes: Array<string | null>): number {
  return codes.reduce((max, code) => {
    const m = code?.match(/^REQ-(\d+)$/);
    return m ? Math.max(max, Number(m[1]) + 1) : max;
  }, 1);
}

export function formatRequirementCode(n: number): string {
  return `REQ-${String(n).padStart(3, '0')}`;
}
