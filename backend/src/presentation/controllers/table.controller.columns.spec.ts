import { EntityNotFoundError, ValidationError } from '../../domain';
import { PrismaTableRepository } from '../../infrastructure/persistence/repositories/table.repository.impl';
import { PrismaColumnRepository } from '../../infrastructure/persistence/repositories/column.repository.impl';
import { PrismaCrudMappingRepository } from '../../infrastructure/persistence/repositories/crud-mapping.repository.impl';
import { FakePrisma } from '../../infrastructure/services/fake-prisma.for-spec';
import { TableController } from './table.controller';

const user = { id: 'u' } as any;

function setup() {
  const db = new FakePrisma();
  db.seed('organization', { id: 'o', name: 'o', slug: 'o' });
  db.seed('project', { id: 'p', organizationId: 'o', name: 'p', slug: 'p' }, { id: 'q', organizationId: 'o', name: 'q', slug: 'q' });
  db.seed('role', { id: 'r', projectId: 'p', name: '営業' }, { id: 'rq', projectId: 'q', name: '別' });
  db.seed('businessFlow', { id: 'f', projectId: 'p', name: 'f' }, { id: 'fq', projectId: 'q', name: 'f' });
  db.seed('informationType', { id: 'iq', projectId: 'q', name: '別' });
  db.seed('table', { id: 't', projectId: 'p', name: 'orders' }, { id: 't2', projectId: 'p', name: 'users' });
  db.seed('column', { id: 'c', tableId: 't', name: 'user_id', description: '注文者' });
  const prisma = db as any;
  const controller = new TableController(
    new PrismaTableRepository(prisma),
    new PrismaColumnRepository(prisma),
    new PrismaCrudMappingRepository(prisma),
    prisma,
    { assertPrincipalAccess: async () => undefined } as any,
  );
  return { db, controller };
}

describe('カラムの作成・更新', () => {
  it('SQL の型名で作成でき、分からない型は使える値を示して断る', async () => {
    const { db, controller } = setup();
    await controller.createColumn(user, 't', { name: 'amount', dataType: 'decimal(10,2)' });
    expect(db.rows('column').find((c) => c.name === 'amount')!.dataType).toBe('FLOAT');
    await expect(controller.createColumn(user, 't', { name: 'x', dataType: 'bytea' })).rejects.toThrow(/bytea.*STRING/);
  });

  it('渡した項目だけを更新する', async () => {
    const { db, controller } = setup();
    await controller.updateColumn(user, 't', 'c', {
      displayName: '注文者ID', dataType: 'uuid', isPrimaryKey: true, foreignKeyTable: 'users', foreignKeyColumn: 'id',
    });
    expect(db.row('column', 'c')).toMatchObject({
      name: 'user_id', displayName: '注文者ID', description: '注文者', dataType: 'UUID',
      isPrimaryKey: true, isNullable: false, isForeignKey: true, foreignKeyTable: 'users', foreignKeyColumn: 'id',
    });
    await controller.updateColumn(user, 't', 'c', { isForeignKey: false, description: null });
    expect(db.row('column', 'c')).toMatchObject({
      description: null, isForeignKey: false, foreignKeyTable: null, foreignKeyColumn: null, displayName: '注文者ID',
    });
  });

  it('参照先の片方だけ・別のテーブルのカラムは断る', async () => {
    const { controller } = setup();
    await expect(controller.updateColumn(user, 't', 'c', { foreignKeyTable: 'users' })).rejects.toBeInstanceOf(ValidationError);
    await expect(controller.updateColumn(user, 't2', 'c', { name: 'x' })).rejects.toBeInstanceOf(EntityNotFoundError);
  });
});

describe('参照先のプロジェクト', () => {
  it('別プロジェクトのロール・フロー・情報種別は紐づけられない', async () => {
    const { db, controller } = setup();
    const mapping = { columnId: 'c', operation: 'READ' as const, roleId: 'r' };
    await expect(controller.createCrudMapping(user, { ...mapping, roleId: 'rq' })).rejects.toBeInstanceOf(EntityNotFoundError);
    await expect(controller.createCrudMapping(user, { ...mapping, flowId: 'fq' })).rejects.toBeInstanceOf(EntityNotFoundError);
    await expect(controller.update(user, 't', { informationTypeId: 'iq' })).rejects.toBeInstanceOf(EntityNotFoundError);
    await expect(controller.create(user, { projectId: 'p', name: 'n', informationTypeId: 'iq' })).rejects.toBeInstanceOf(EntityNotFoundError);
    expect(db.rows('crudMapping')).toHaveLength(0);
    await controller.createCrudMapping(user, { ...mapping, flowId: 'f' });
    expect(db.rows('crudMapping')).toHaveLength(1);
  });
});

describe('CSV の取り込み', () => {
  it('引用符の中に改行がある説明も1行として読み、エラーの行番号は元のファイルに合わせる', async () => {
    const { db, controller } = setup();
    const csv = '\uFEFFtable_name,column_name,data_type,description\nitems,name,varchar,"1行目\n2行目"\nitems,,int,\nitems,price,int,';
    const result = await controller.importCsv(user, { projectId: 'p', csv });
    expect(result).toMatchObject({ tablesCreated: 1, columnsCreated: 2, errors: ['行 4: テーブル名またはカラム名が空です'] });
    const table = db.rows('table').find((t) => t.name === 'items')!;
    expect(db.rows('column').filter((c) => c.tableId === table.id)).toMatchObject([
      { name: 'name', dataType: 'STRING', description: '1行目\n2行目' },
      { name: 'price', dataType: 'INTEGER' },
    ]);
  });
});
