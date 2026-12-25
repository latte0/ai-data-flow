import { BadRequestException, HttpException } from '@nestjs/common';
import { DatabaseConnectionController } from './database-connection.controller';
import { FakePrisma } from '../../infrastructure/services/fake-prisma.for-spec';

const pgQuery = jest.fn();
jest.mock('pg', () => ({
  Client: class {
    connect = async () => undefined;
    query = (sql: string) => pgQuery(sql);
    end = async () => undefined;
  },
}));
const createConnection = jest.fn();
jest.mock('mysql2/promise', () => ({ createConnection: (...args: unknown[]) => createConnection(...args) }));

const col = (table_name: string, column_name: string, data_type: string, ordinal_position: number, extra = {}) => ({
  table_name, column_name, data_type, is_nullable: 'NO', column_default: null, ordinal_position, ...extra,
});
const TABLES = [{ table_name: 'orders' }, { table_name: 'users' }];
const COLUMNS = [
  col('orders', 'id', 'uuid', 1),
  col('orders', 'user_id', 'uuid', 2),
  col('users', 'id', 'uuid', 1),
  col('users', 'email', 'character varying', 2),
];
const KEYS = [
  { kind: 'p', table_name: 'orders', column_name: 'id', foreign_table: null, foreign_column: null },
  { kind: 'p', table_name: 'users', column_name: 'id', foreign_table: null, foreign_column: null },
  { kind: 'u', table_name: 'users', column_name: 'email', foreign_table: null, foreign_column: null },
  { kind: 'f', table_name: 'orders', column_name: 'user_id', foreign_table: 'users', foreign_column: 'id' },
];

function setup(dialect: string) {
  const db = new FakePrisma();
  db.seed('organization', { id: 'o', name: 'o', slug: 'o' });
  db.seed('project', { id: 'p', organizationId: 'o', name: 'p', slug: 'p' });
  db.seed('databaseConnection', { id: 'c', projectId: 'p', name: 'db', dialect, connStringEnc: 'x' });
  const controller = new DatabaseConnectionController(
    db as any,
    { decrypt: () => 'conn' } as any,
    { assertPrincipalAccess: async () => undefined } as any,
  );
  const column = (table: string, name: string) => {
    const t = db.rows('table').find((r) => r.name === table)!;
    return db.rows('column').find((r) => r.tableId === t.id && r.name === name)!;
  };
  return { db, column, introspect: () => controller.introspect({ id: 'u' } as any, 'c') };
}

beforeEach(() => {
  pgQuery.mockReset();
  createConnection.mockReset();
  pgQuery.mockImplementation(async (sql: string) => ({
    rows: sql.includes('pg_constraint') ? KEYS : sql.includes('information_schema.columns') ? COLUMNS : TABLES,
  }));
});

describe('DB 接続の解析', () => {
  it('主キー・一意・外部キーと参照先を取り込む', async () => {
    const { column, introspect } = setup('postgres');
    await introspect();
    expect(column('orders', 'id')).toMatchObject({ isPrimaryKey: true, isForeignKey: false });
    expect(column('users', 'email')).toMatchObject({ isPrimaryKey: false, isUnique: true });
    expect(column('orders', 'user_id')).toMatchObject({
      isForeignKey: true, foreignKeyTable: 'users', foreignKeyColumn: 'id',
    });
  });

  it('再解析しても、画面で入れた表示名・説明と、DB に制約が無い外部キーは残る', async () => {
    const { db, column, introspect } = setup('postgres');
    await introspect();
    const email = column('users', 'email');
    await (db as any).column.update({
      where: { id: email.id },
      data: { displayName: 'メール', description: '連絡先', isForeignKey: true, foreignKeyTable: 'mails', foreignKeyColumn: 'address' },
    });
    await introspect();
    expect(column('users', 'email')).toMatchObject({
      id: email.id, displayName: 'メール', description: '連絡先', isForeignKey: true, foreignKeyTable: 'mails', isUnique: true,
    });
  });

  it('MySQL でもキーを取り込む', async () => {
    createConnection.mockResolvedValue({
      query: async (sql: string) => [
        sql.includes('key_column_usage')
          ? KEYS.filter((k) => k.kind === 'f')
          : sql.includes("'PRI'")
          ? KEYS.filter((k) => k.kind !== 'f')
          : sql.includes('information_schema.columns') ? COLUMNS : TABLES,
      ],
      end: async () => undefined,
    });
    const { column, introspect } = setup('mysql');
    await introspect();
    expect(column('orders', 'user_id')).toMatchObject({ isForeignKey: true, foreignKeyTable: 'users' });
    expect(column('orders', 'id').isPrimaryKey).toBe(true);
  });

  it('MySQL に接続できないときは 400 で理由を返す', async () => {
    createConnection.mockRejectedValue(new Error('ECONNREFUSED'));
    const error = await setup('mysql').introspect().catch((e) => e);
    expect(error).toBeInstanceOf(HttpException);
    expect(error.getStatus()).toBe(new BadRequestException().getStatus());
    expect(error.message).toContain('ECONNREFUSED');
  });
});
