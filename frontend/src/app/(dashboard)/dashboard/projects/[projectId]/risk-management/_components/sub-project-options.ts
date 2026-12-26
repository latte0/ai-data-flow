import type { SubProjectMaster } from '@/lib/masters';

/** 領域（SubProject）の入れ子 select 用の選択肢（親→子をインデント）。 */
export function subProjectOptions(
  subs: SubProjectMaster[],
): { id: string; label: string }[] {
  const ids = new Set(subs.map((s) => s.id));
  const byParent = new Map<string | null, SubProjectMaster[]>();
  for (const s of subs) {
    const key = s.parentId && ids.has(s.parentId) ? s.parentId : null;
    const arr = byParent.get(key) ?? [];
    arr.push(s);
    byParent.set(key, arr);
  }
  const out: { id: string; label: string }[] = [];
  const seen = new Set<string>();
  const visit = (parentId: string | null, depth: number) => {
    const children = (byParent.get(parentId) ?? [])
      .slice()
      .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
    for (const c of children) {
      if (seen.has(c.id)) continue; // データ側の循環に備える
      seen.add(c.id);
      out.push({
        id: c.id,
        label: depth > 0 ? `${'　'.repeat(depth - 1)}　└ ${c.name}` : c.name,
      });
      visit(c.id, depth + 1);
    }
  };
  visit(null, 0);
  return out;
}
