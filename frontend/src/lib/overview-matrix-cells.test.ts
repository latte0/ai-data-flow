import { describe, expect, it } from 'vitest';
import type { OverviewMatrixCell, OverviewMatrixSnapshot } from './overview-matrix';
import {
  cellKey,
  copyMatrixContent,
  foldLayers,
  moveCellsToLayer,
  type CellMap,
} from './overview-matrix-cells';

const cell = (r: string, c: string, l: string | null, value: string | null): OverviewMatrixCell => ({
  rowItemId: r,
  colItemId: c,
  layerItemId: l,
  value,
  note: null,
  isApplicable: true,
  reason: null,
});
const mapOf = (...list: OverviewMatrixCell[]): CellMap =>
  Object.fromEntries(list.map((c) => [cellKey(c.rowItemId, c.colItemId, c.layerItemId), c]));
const values = (m: CellMap) => Object.fromEntries(Object.entries(m).map(([k, c]) => [k, c.value]));

describe('moveCellsToLayer', () => {
  it('2軸のセルを、第3軸の最初の項目へ移す', () => {
    const next = moveCellsToLayer(mapOf(cell('r1', 'c1', null, 'あ'), cell('r1', 'c2', null, 'い')), 'l1');
    expect(values(next)).toEqual({ 'r1|c1|l1': 'あ', 'r1|c2|l1': 'い' });
    expect(next['r1|c1|l1'].layerItemId).toBe('l1');
  });
});

describe('foldLayers', () => {
  it('層を外すと、内容のある最初の層のセルが2軸のセルとして残る', () => {
    const { cells, dropped } = foldLayers(
      mapOf(cell('r1', 'c1', 'l1', 'あ'), cell('r1', 'c2', 'l1', null), cell('r1', 'c2', 'l2', 'い')),
      ['l1', 'l2'],
    );
    expect(values(cells)).toEqual({ 'r1|c1|': 'あ', 'r1|c2|': 'い' });
    expect(dropped).toBe(0);
  });

  it('同じ行×列で複数の層に内容があれば、残せない数を返す', () => {
    const { cells, dropped } = foldLayers(
      mapOf(cell('r1', 'c1', 'l1', 'あ'), cell('r1', 'c1', 'l2', 'い')),
      ['l1', 'l2'],
    );
    expect(values(cells)).toEqual({ 'r1|c1|': 'あ' });
    expect(dropped).toBe(1);
  });

  it('非該当・備考だけのセルも内容として扱う', () => {
    const off = { ...cell('r1', 'c1', 'l2', null), isApplicable: false, reason: '対象外' };
    const { cells } = foldLayers(mapOf(cell('r1', 'c1', 'l1', null), off), ['l1', 'l2']);
    expect(cells['r1|c1|']).toMatchObject({ isApplicable: false, reason: '対象外', layerItemId: null });
  });

  it('最初の層を足して外すと元に戻る', () => {
    const before = mapOf(cell('r1', 'c1', null, 'あ'));
    expect(foldLayers(moveCellsToLayer(before, 'l1'), ['l1']).cells).toEqual(before);
  });
});

describe('copyMatrixContent', () => {
  it('軸項目に新しい id を振り、セルの参照も付け替える', () => {
    const item = (id: string) => ({ id, label: id, order: 0, sourceType: 'FREE', sourceId: null });
    const src = {
      axes: [
        { id: 'a0', axisIndex: 0, name: '行', side: 'COL', items: [item('r1')] },
        { id: 'a1', axisIndex: 1, name: '列', side: 'COL', items: [item('c1')] },
        { id: 'a2', axisIndex: 2, name: '層', side: 'COL', items: [item('l1')] },
      ],
      cells: [cell('r1', 'c1', 'l1', 'あ'), cell('r1', 'c1', null, 'い')],
    } as unknown as OverviewMatrixSnapshot;
    let n = 0;
    const copy = copyMatrixContent(src, () => `new${++n}`);
    expect(copy.axes.map((a) => a.items[0].id)).toEqual(['new1', 'new2', 'new3']);
    expect(copy.cells.map((c) => [c.rowItemId, c.colItemId, c.layerItemId])).toEqual([
      ['new1', 'new2', 'new3'],
      ['new1', 'new2', null],
    ]);
  });
});
