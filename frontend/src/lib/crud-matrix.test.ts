import { describe, expect, it } from 'vitest';
import { aggregateCrud, planCellChange, type CrudTable } from './crud-matrix';

const mapping = (id: string, operation: 'CREATE' | 'READ' | 'UPDATE' | 'DELETE', roleId = 'r1', flowId: string | null = null) => ({
  id,
  operation,
  roleId,
  flowId,
});

const tables: CrudTable[] = [
  {
    id: 't1',
    name: 'orders',
    columns: [
      { id: 'c1', name: 'id', crudMappings: [mapping('m1', 'READ'), mapping('m2', 'READ', 'r1', 'f1')] },
      { id: 'c2', name: 'status', crudMappings: [mapping('m3', 'READ'), mapping('m4', 'UPDATE', 'r2')] },
    ],
  },
  { id: 't2', name: 'empty', columns: [] },
];

describe('aggregateCrud', () => {
  it('同じ操作×ロール×業務をまとめ、もとの登録の id をすべて持つ', () => {
    const aggs = aggregateCrud(tables);
    expect(aggs).toHaveLength(3);
    expect(aggs.find((a) => a.roleId === 'r1' && a.flowId === null)).toMatchObject({
      tableId: 't1',
      operation: 'READ',
      ids: ['m1', 'm3'],
    });
  });

  it('カラムが返らないテーブルがあっても落ちない', () => {
    expect(aggregateCrud([{ id: 't', name: 'x' }])).toEqual([]);
  });
});

describe('planCellChange', () => {
  const aggs = aggregateCrud(tables);

  it('外した操作は、全カラム・全業務の登録を消す（1件だけ消すと表に残る）', () => {
    const plan = planCellChange(aggs, 't1', 'r1', { CREATE: false, READ: false, UPDATE: false, DELETE: false });
    expect(plan.create).toEqual([]);
    expect([...plan.remove].sort()).toEqual(['m1', 'm2', 'm3']);
  });

  it('付けた操作だけを登録し、変わらない操作には触らない', () => {
    const plan = planCellChange(aggs, 't1', 'r1', { CREATE: true, READ: true, UPDATE: false, DELETE: false });
    expect(plan).toEqual({ create: ['CREATE'], remove: [] });
  });
});
