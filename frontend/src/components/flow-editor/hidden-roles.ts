/**
 * hidden-roles.ts — フロー図で非表示にしたロール（レーン）の記憶（フローごと・ブラウザごと）。
 *
 * 「表示するロール」ではなく「隠したロール」を覚える。表示側を覚えると、あとから作られた
 * ロール（AI 生成・MCP・ロール画面）が一覧に無いという理由で隠れ、そのノードが
 * 「未割当」レーンに出てしまう。
 */

const storageKey = (flowId: string) => `flow-hidden-roles-${flowId}`;

export function loadHiddenRoleIds(flowId: string): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey(flowId)) ?? '[]');
    return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function saveHiddenRoleIds(flowId: string, ids: string[]): void {
  try {
    localStorage.setItem(storageKey(flowId), JSON.stringify(ids));
  } catch {
    /* localStorage が使えなくても、この画面の間は隠したままにできる */
  }
}

export function visibleRolesOf<T extends { id: string }>(roles: T[], hiddenIds: string[]): T[] {
  const hidden = new Set(hiddenIds);
  return roles.filter((r) => !hidden.has(r.id));
}
