import { describe, expect, it } from 'vitest';
import type { ErTableDto } from '@/lib/data-objects';
import { CARD_W, cardHeight, placeUnpositioned, pointFrom } from './er-layout';

const table = (id: string, x: number, y: number, columns = 3): ErTableDto => ({
  id,
  name: id,
  displayName: null,
  description: null,
  dataObjectId: null,
  erPositionX: x,
  erPositionY: y,
  columns: Array.from({ length: columns }, (_, i) => ({
    id: `${id}-${i}`, name: `c${i}`, displayName: null, dataType: 'STRING', description: null,
    isPrimaryKey: false, isForeignKey: false, isNullable: true, isUnique: false,
    foreignKeyTable: null, foreignKeyColumn: null, order: i,
  })),
});

describe('placeUnpositioned', () => {
  it('すべて配置済みなら何もしない', () => {
    expect(placeUnpositioned([], [table('a', 10, 10), table('b', 0, 50)]).size).toBe(0);
  });

  it('すべて未配置なら全体を整列する', () => {
    const placed = placeUnpositioned([], [table('a', 0, 0), table('b', 0, 0)]);
    expect(Array.from(placed.keys()).sort()).toEqual(['a', 'b']);
    expect(placed.get('a')).not.toEqual(placed.get('b'));
  });

  it('未配置のものだけを、配置済みの範囲の外へ重ならないように置く', () => {
    const fixed = [table('a', 300, 200, 20), table('b', 900, -400)];
    const added = [table('new1', 0, 0), table('new2', 0, 0)];
    const placed = placeUnpositioned([], [...fixed, ...added]);
    expect(Array.from(placed.keys()).sort()).toEqual(['new1', 'new2']);
    const bottom = Math.max(...fixed.map((t) => t.erPositionY + cardHeight(t, 'all')));
    const [p1, p2] = [placed.get('new1')!, placed.get('new2')!];
    expect(p1.y).toBeGreaterThan(bottom);
    expect(p2.y).toBeGreaterThan(bottom);
    expect(Math.abs(p1.x - p2.x)).toBeGreaterThanOrEqual(CARD_W);
    expect(Math.min(p1.x, p2.x)).toBe(300);
  });
});

describe('pointFrom', () => {
  it('線の端から指定した距離だけ内側の点を返す。短い線では中央を越えない', () => {
    expect(pointFrom({ x: 0, y: 0 }, { x: 100, y: 0 }, 14).x).toBeCloseTo(14);
    expect(pointFrom({ x: 0, y: 0 }, { x: 0, y: 20 }, 14)).toEqual({ x: 0, y: 6 });
    expect(pointFrom({ x: 5, y: 5 }, { x: 5, y: 5 }, 14)).toEqual({ x: 5, y: 5 });
  });
});
