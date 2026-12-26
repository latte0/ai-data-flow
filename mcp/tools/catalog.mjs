/**
 * データカタログ（テーブル/カラム/CRUD）
 */

import { z } from 'zod';
import { wrap } from '../lib/api.mjs';

const dataTypeSchema = z
  .string()
  .describe(
    'データ型。STRING / INTEGER / FLOAT / BOOLEAN / DATE / DATETIME / JSON / TEXT / UUID のいずれか。' +
      '一般的な SQL の型名（varchar(255), bigint, timestamptz など）を渡すとサーバ側で変換する。対応しない型は 400 になる',
  );

export function registerTools(server, call) {
  server.tool(
    'table_list',
    'プロジェクトのテーブル一覧を取得する（データカタログ）。includeColumns=true で、カラムと CRUD の登録' +
      '（どのロールがどの工程で作成・参照・更新・削除するか）も返す（CRUD表の元データ）。',
    {
      projectId: z.string().describe('プロジェクトID'),
      includeColumns: z.boolean().optional().describe('true でカラムと CRUD の登録も含める'),
    },
    wrap(({ projectId, includeColumns }) =>
      call('GET', `/tables/project/${projectId}`, { query: includeColumns ? { include: 'columns' } : undefined }),
    ),
  );

  server.tool(
    'table_get',
    'テーブル詳細を取得する（カラム含む）。columnId を渡すと、そのカラムの CRUD の登録だけを返す。',
    {
      id: z.string().describe('テーブルID'),
      columnId: z.string().optional().describe('カラムID（そのカラムを、誰がどの工程で作成・参照・更新・削除するか）'),
    },
    wrap(({ id, columnId }) =>
      columnId ? call('GET', `/tables/${id}/columns/${columnId}/crud-mappings`) : call('GET', `/tables/${id}`),
    ),
  );

  server.tool(
    'table_create',
    'テーブルを作成する。informationTypeId で情報種別マスタに紐付けられる。',
    {
      projectId: z.string().describe('プロジェクトID'),
      name: z.string().describe('テーブル物理名（例: orders）'),
      displayName: z.string().optional().describe('表示名（例: 受注）'),
      description: z.string().optional().describe('説明'),
      tags: z.array(z.string()).optional().describe('タグの配列'),
      informationTypeId: z.string().optional().describe('紐づく情報種別マスタID'),
    },
    wrap((body) => call('POST', '/tables', { body })),
  );

  server.tool(
    'table_update',
    'テーブルを更新する。',
    {
      id: z.string().describe('テーブルID'),
      name: z.string().optional().describe('テーブル物理名'),
      displayName: z.string().optional().describe('表示名'),
      description: z.string().optional().describe('説明'),
      tags: z.array(z.string()).optional().describe('タグの配列'),
      informationTypeId: z.string().nullable().optional().describe('情報種別マスタID（null で解除）'),
    },
    wrap(({ id, ...body }) => call('PUT', `/tables/${id}`, { body })),
  );

  server.tool(
    'column_create',
    'テーブルにカラムを作成する。',
    {
      tableId: z.string().describe('テーブルID'),
      name: z.string().describe('カラム物理名（例: order_id）'),
      displayName: z.string().optional().describe('表示名'),
      dataType: dataTypeSchema.optional(),
      description: z.string().optional().describe('説明'),
      isPrimaryKey: z.boolean().optional().describe('主キーか'),
      isForeignKey: z.boolean().optional().describe('外部キーか'),
      isNullable: z.boolean().optional().describe('NULL 許可か'),
      isUnique: z.boolean().optional().describe('一意制約か'),
      defaultValue: z.string().optional().describe('デフォルト値'),
      foreignKeyTable: z.string().optional().describe('参照先テーブル名（FKの場合）'),
      foreignKeyColumn: z.string().optional().describe('参照先カラム名（FKの場合）'),
      order: z.number().optional().describe('並び順'),
    },
    wrap(({ tableId, ...body }) => call('POST', `/tables/${tableId}/columns`, { body })),
  );

  server.tool(
    'column_update',
    'カラムを部分更新する（渡した項目だけ変わる）。表示名・説明・データ型・主キー・外部キーなど。',
    {
      tableId: z.string().describe('テーブルID'),
      columnId: z.string().describe('カラムID（table_get で取得）'),
      name: z.string().optional().describe('カラム物理名'),
      displayName: z.string().nullable().optional().describe('表示名（null で解除）'),
      dataType: dataTypeSchema.optional(),
      description: z.string().nullable().optional().describe('説明（null で解除）'),
      isPrimaryKey: z.boolean().optional().describe('主キーか（true にすると NULL 不可になる）'),
      isForeignKey: z
        .boolean()
        .optional()
        .describe('false で外部キーを外す。設定するときは foreignKeyTable と foreignKeyColumn を渡す'),
      isNullable: z.boolean().optional().describe('NULL 許可か'),
      isUnique: z.boolean().optional().describe('一意制約か'),
      defaultValue: z.string().nullable().optional().describe('デフォルト値（null で解除）'),
      foreignKeyTable: z.string().nullable().optional().describe('参照先テーブル名（foreignKeyColumn と組で指定）'),
      foreignKeyColumn: z.string().nullable().optional().describe('参照先カラム名（foreignKeyTable と組で指定）'),
      order: z.number().optional().describe('並び順'),
    },
    wrap(({ tableId, columnId, ...body }) =>
      call('PUT', `/tables/${tableId}/columns/${columnId}`, { body }),
    ),
  );

  server.tool(
    'crud_mapping_create',
    'CRUDマッピングを作成する（カラム×ロール×操作。任意でフロー/フローノードに紐付け）。' +
      'columnId と roleId は必須。削除は record_delete（type=crud_mapping。ID は table_list の includeColumns=true で取得）。',
    {
      columnId: z.string().describe('カラムID'),
      operation: z
        .enum(['CREATE', 'READ', 'UPDATE', 'DELETE'])
        .describe('操作（C/R/U/D）'),
      roleId: z.string().describe('操作するロールID（role_list で取得）'),
      flowId: z.string().optional().describe('紐付ける業務フローID'),
      flowNodeId: z.string().optional().describe('紐付けるフローノードID（工程）'),
      how: z.string().optional().describe('どうやって操作するか'),
      condition: z.string().optional().describe('操作の条件'),
      description: z.string().optional().describe('説明'),
    },
    wrap((body) => call('POST', '/tables/crud-mappings', { body })),
  );

  server.tool(
    'table_import',
    'テーブルとカラムをまとめて登録する。CSV は決まった列（table_name, column_name が必須。ほかに display_name, data_type, ' +
      'description, is_primary_key, is_foreign_key, is_nullable, is_unique, default_value, foreign_key_table, ' +
      'foreign_key_column）で書く。SCHEMA_TEXT は CREATE TABLE 文などをAIが読み取る（Anthropic APIキーの設定が必要）。',
    {
      projectId: z.string().describe('プロジェクトID'),
      format: z.enum(['CSV', 'SCHEMA_TEXT']).describe('text の形式'),
      text: z.string().describe('CSV またはスキーマ定義の中身'),
    },
    wrap(({ projectId, format, text }) =>
      format === 'CSV'
        ? call('POST', '/tables/import/csv', { body: { projectId, csv: text } })
        : call('POST', `/projects/${projectId}/catalog/analyze-schema`, { body: { schemaText: text } }),
    ),
  );

  server.tool(
    'role_permission_set',
    'ロールの権限を設定する。API は呼び出せるかどうか（allowed）、STATUS はテーブルがそのステータスのときにできる操作' +
      '（operations）。いまの設定は record_list（type=api_endpoint / table_status）で見られる。',
    {
      target: z.enum(['API', 'STATUS']).describe('権限の対象'),
      targetId: z.string().describe('APIのID、またはステータスのID'),
      roleId: z.string().describe('ロールID（role_list で取得）'),
      allowed: z.boolean().optional().describe('target=API で必須。呼び出せるなら true'),
      operations: z
        .array(z.string())
        .optional()
        .describe('target=STATUS で必須。できる操作の一覧（C / R / U / D / 承認。空配列で操作不可）'),
      note: z.string().optional().describe('補足'),
    },
    wrap(({ target, targetId, roleId, allowed, operations, note }) => {
      const required = target === 'API' ? { allowed } : { operations };
      const [[name, value]] = Object.entries(required);
      if (value === undefined) throw new Error(`target=${target} では ${name} が必要です`);
      const body = { ...required, ...(note !== undefined ? { note } : {}) };
      return target === 'API'
        ? call('PUT', `/api-endpoints/${targetId}/roles/${roleId}`, { body })
        : call('PUT', `/statuses/${targetId}/roles/${roleId}`, { body });
    }),
  );
}
