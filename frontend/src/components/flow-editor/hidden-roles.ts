/**
 * hidden-roles.ts — フロー図で非表示にしたロール（レーン）の記憶（フローごと・ブラウザごと）。
 *
 * 「表示するロール」ではなく「隠したロール」を覚える。表示側を覚えると、あとから作られた
 * ロール（AI 生成・MCP・ロール画面）が一覧に無いという理由で隠れ、そのノードが
 * 「未割当」レーンに出てしまう。
 */

const storageKey = (flowId: string) => `flow-hidden-roles-${flowId}`;

/** 覚えている「隠したロール」。まだ選んでいないフローは null（図で使っていないロールを隠して開く）。 */
export function loadHiddenRoleIds(flowId: string): string[] | null {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey(flowId)) ?? 'null');
    return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : null;
  } catch {
    return null;
  }
}

/** null を渡すと「まだ選んでいない」に戻す。 */
export function saveHiddenRoleIds(flowId: string, ids: string[] | null): void {
  try {
    if (ids) localStorage.setItem(storageKey(flowId), JSON.stringify(ids));
    else localStorage.removeItem(storageKey(flowId));
  } catch {
    /* localStorage が使えなくても、この画面の間は隠したままにできる */
  }
}

/** 表示するロール。隠したロールでも、工程が入っていれば（usedIds）表示する。 */
export function visibleRolesOf<T extends { id: string }>(
  roles: T[],
  hiddenIds: readonly string[],
  usedIds: readonly string[] = [],
): T[] {
  const hidden = new Set(hiddenIds);
  for (const id of usedIds) hidden.delete(id);
  return roles.filter((r) => !hidden.has(r.id));
}
