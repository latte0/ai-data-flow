// 俯瞰マトリクスのセルを、軸の構成が変わっても失わないための純関数。

import type {
  OverviewMatrixAxisInput,
  OverviewMatrixCell,
  OverviewMatrixCellInput,
  OverviewMatrixSnapshot,
} from './overview-matrix';

// セルは (rowItemId|colItemId|layerItemId??'') をキーにした Record で保持する。
export type CellKey = string;
export type CellMap = Record<CellKey, OverviewMatrixCell>;

export const cellKey = (
  rowItemId: string,
  colItemId: string,
  layerItemId: string | null | undefined,
): CellKey => `${rowItemId}|${colItemId}|${layerItemId ?? ''}`;

const hasContent = (c: OverviewMatrixCell): boolean =>
  Boolean(c.value || c.note || c.reason) || !c.isApplicable;

/**
 * 2軸のセル（layerItemId なし）を、第3軸に初めて足した項目へ移す。
 * 層ができると 2軸のセルは表に出ず保存もされないため、移さないと内容が消える。
 */
export function moveCellsToLayer(cells: CellMap, layerItemId: string): CellMap {
  const next: CellMap = {};
  for (const [key, c] of Object.entries(cells)) {
    if (c.layerItemId) next[key] = c;
    else next[cellKey(c.rowItemId, c.colItemId, layerItemId)] = { ...c, layerItemId };
  }
  return next;
}

/**
 * 第3軸を外して 2軸に戻す。行×列ごとに、内容のある最初の層のセルを残す。
 * dropped は、複数の層に内容があって残せないセルの数（呼び出し側で確認を取る）。
 */
export function foldLayers(
  cells: CellMap,
  layerItemIds: string[],
): { cells: CellMap; dropped: number } {
  const rank = new Map(layerItemIds.map((id, i) => [id, i]));
  const rankOf = (c: OverviewMatrixCell) => rank.get(c.layerItemId ?? '') ?? -1;
  const next: CellMap = {};
  let dropped = 0;
  for (const c of Object.values(cells).sort((a, b) => rankOf(a) - rankOf(b))) {
    const key = cellKey(c.rowItemId, c.colItemId, null);
    const kept = next[key];
    if (!kept || (!hasContent(kept) && hasContent(c))) {
      next[key] = { ...c, layerItemId: null };
    } else if (hasContent(c)) {
      dropped += 1;
    }
  }
  return { cells: next, dropped };
}

/**
 * 複製用に、軸項目へ新しい id を振ってセルの参照も付け替える。
 * 軸項目の id は全マトリクス共通の主キーなので、元の id のままでは保存できない。
 */
export function copyMatrixContent(
  src: Pick<OverviewMatrixSnapshot, 'axes' | 'cells'>,
  newId: () => string = () => crypto.randomUUID(),
): { axes: OverviewMatrixAxisInput[]; cells: OverviewMatrixCellInput[] } {
  const idMap = new Map<string, string>();
  const axes = src.axes.map((a) => ({
    axisIndex: a.axisIndex,
    name: a.name,
    side: a.side,
    items: a.items.map((it) => {
      const id = newId();
      idMap.set(it.id, id);
      return {
        id,
        label: it.label,
        order: it.order,
        sourceType: it.sourceType,
        sourceId: it.sourceId,
      };
    }),
  }));
  const cells = src.cells.flatMap((c) => {
    const rowItemId = idMap.get(c.rowItemId);
    const colItemId = idMap.get(c.colItemId);
    if (!rowItemId || !colItemId) return [];
    return [
      {
        rowItemId,
        colItemId,
        layerItemId: c.layerItemId ? (idMap.get(c.layerItemId) ?? null) : null,
        value: c.value,
        note: c.note,
        isApplicable: c.isApplicable,
        reason: c.reason,
      },
    ];
  });
  return { axes, cells };
}
