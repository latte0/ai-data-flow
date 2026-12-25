/** parentId で入れ子になった行のうち、rootId の下にぶら下がる子孫の数（自分は含めない）。 */
export function countDescendants(
  rows: Array<{ id: string; parentId?: string | null }>,
  rootId: string,
): number {
  const seen = new Set([rootId]);
  const queue = [rootId];
  while (queue.length > 0) {
    const parentId = queue.shift();
    for (const row of rows) {
      if (row.parentId !== parentId || seen.has(row.id)) continue;
      seen.add(row.id);
      queue.push(row.id);
    }
  }
  return seen.size - 1;
}
