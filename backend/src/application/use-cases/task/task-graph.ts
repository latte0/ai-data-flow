import { EntityNotFoundError, ITaskRepository, Task, ValidationError } from '../../../domain';

/**
 * predecessor → successor を足すと循環する場合、その経路（successor → … → predecessor）を返す。
 * 循環しなければ null。直接の逆向きだけでなく、間に何件挟まっていても検出する。
 */
export function findDependencyCycle(
  dependencies: ReadonlyArray<{ predecessorId: string; successorId: string }>,
  predecessorId: string,
  successorId: string,
): string[] | null {
  const next = new Map<string, string[]>();
  for (const d of dependencies) {
    const list = next.get(d.predecessorId);
    if (list) list.push(d.successorId);
    else next.set(d.predecessorId, [d.successorId]);
  }
  const cameFrom = new Map<string, string | null>([[successorId, null]]);
  const queue = [successorId];
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i];
    if (id === predecessorId) {
      const path: string[] = [];
      for (let at: string | null = id; at !== null; at = cameFrom.get(at) ?? null) path.unshift(at);
      return path;
    }
    for (const to of next.get(id) ?? []) {
      if (cameFrom.has(to)) continue;
      cameFrom.set(to, id);
      queue.push(to);
    }
  }
  return null;
}

/** ancestorId が taskId の先祖（親・親の親…）か。自分自身は含まない。 */
export function isAncestorOf(
  parentOf: ReadonlyMap<string, string | null>,
  ancestorId: string,
  taskId: string,
): boolean {
  const visited = new Set([taskId]);
  let at = parentOf.get(taskId) ?? null;
  while (at !== null && !visited.has(at)) {
    if (at === ancestorId) return true;
    visited.add(at);
    at = parentOf.get(at) ?? null;
  }
  return false;
}

/** 所属エピックとして指定できるのは、同じプロジェクトの種別 EPIC のタスク（自分以外）だけ。 */
export function assertValidEpic(
  epic: Task | null | undefined,
  epicId: string,
  child: { id: string | null; projectId: string },
): void {
  if (!epic || epic.projectId !== child.projectId) throw new EntityNotFoundError('Task', epicId);
  if (epic.id === child.id) throw new ValidationError('自分自身をエピックに指定することはできません');
  if (epic.issueType !== 'EPIC') {
    throw new ValidationError(`「${epic.title}」はエピックではありません（種別をエピックにしてください）`);
  }
}

export async function assertEpicInProject(
  taskRepository: ITaskRepository,
  epicId: string,
  child: { id: string | null; projectId: string },
): Promise<void> {
  assertValidEpic(await taskRepository.findById(epicId), epicId, child);
}

/** 新しいタスクを兄弟の末尾に置くための order。指定なしで作り続けても、作った順に並ぶ。 */
export function nextSiblingOrder(
  tasks: Array<{ parentId: string | null; order: number }>,
  parentId: string | null,
): number {
  return tasks
    .filter((t) => t.parentId === parentId)
    .reduce((next, t) => Math.max(next, t.order + 1), 0);
}
