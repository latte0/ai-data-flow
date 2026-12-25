/**
 * CRUD表の集計と保存計画（表示に依存しない部分）。
 * CRUD はカラム単位で登録されるが、表ではテーブル×ロール（または業務）にまとめて見せる。
 */

export type CrudOp = 'CREATE' | 'READ' | 'UPDATE' | 'DELETE';
export const CRUD_OPS: CrudOp[] = ['CREATE', 'READ', 'UPDATE', 'DELETE'];

export type CrudMappingRow = {
  id: string;
  operation: CrudOp;
  roleId: string;
  flowId?: string | null;
  flowNodeId?: string | null;
  how?: string | null;
};
export type CrudColumn = { id: string; name: string; crudMappings?: CrudMappingRow[] };
export type CrudTable = { id: string; name: string; displayName?: string | null; columns?: CrudColumn[] };

/** テーブル×操作×ロール×業務にまとめた1件。ids はまとめる前の登録すべて。 */
export type CrudAgg = {
  ids: string[];
  tableId: string;
  operation: CrudOp;
  roleId: string;
  flowId: string | null;
};

export function aggregateCrud(tables: CrudTable[]): CrudAgg[] {
  const map = new Map<string, CrudAgg>();
  for (const table of tables) {
    for (const column of table.columns ?? []) {
      for (const mapping of column.crudMappings ?? []) {
        const flowId = mapping.flowId ?? null;
        const key = `${table.id}:${mapping.operation}:${mapping.roleId}:${flowId ?? ''}`;
        const found = map.get(key);
        if (found) found.ids.push(mapping.id);
        else {
          map.set(key, {
            ids: [mapping.id],
            tableId: table.id,
            operation: mapping.operation,
            roleId: mapping.roleId,
            flowId,
          });
        }
      }
    }
  }
  return Array.from(map.values());
}

/** セル（テーブル×ロール）を want の状態にするために、登録する操作と、消す登録の id を返す。 */
export function planCellChange(
  aggs: CrudAgg[],
  tableId: string,
  roleId: string,
  want: Record<CrudOp, boolean>,
): { create: CrudOp[]; remove: string[] } {
  const cell = aggs.filter((agg) => agg.tableId === tableId && agg.roleId === roleId);
  const has = (op: CrudOp) => cell.some((agg) => agg.operation === op);
  return {
    create: CRUD_OPS.filter((op) => want[op] && !has(op)),
    remove: cell.filter((agg) => !want[agg.operation]).flatMap((agg) => agg.ids),
  };
}
