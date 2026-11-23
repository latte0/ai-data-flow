/**
 * Undo/Redo の restore で、スナップショットのノードが指す roleId を「今も存在するロール」に
 * 限定するための解決関数を作る。存在しない（削除済み・他プロジェクト）roleId は null（未割当）。
 */
export function liveRoleIdResolver(
  liveRoleIds: Iterable<string>,
): (roleId: string | null | undefined) => string | null {
  const live = new Set(liveRoleIds);
  return (roleId) => (roleId && live.has(roleId) ? roleId : null);
}
