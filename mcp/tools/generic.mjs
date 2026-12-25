/**
 * 汎用・コアツール（フォールバック / 接続確認）
 *
 * - list_capabilities: OpenAPI 全ルートをタグ別に列挙（curated ツールにない操作を探す）
 * - api_request:       任意ルートを直接叩く脱出ハッチ
 * - whoami:            GET /auth/me による疎通・認証確認
 */

import { z } from 'zod';
import { ok, wrap } from '../lib/api.mjs';
import { listOperations } from '../lib/openapi.mjs';

export function registerTools(server, call) {
  server.tool(
    'list_capabilities',
    'バックエンドの全ルートをタグ（ドメイン）別に列挙する。専用ツールにも record_* にも無い操作はこれで探し、' +
      '見つけた method/path を api_request で叩く。domain でタグ名かパスを部分一致で絞り込むと、' +
      '本文（body）とクエリ（query）の項目・選択肢・必須（*）も返す（例: "GAP", "添付", "dfd", "business-flows"）。' +
      '省略時は全ルートの一覧だけを返すので長い。先に絞り込むとよい。',
    {
      domain: z
        .string()
        .optional()
        .describe('タグ名またはパスの部分一致（大文字小文字無視）。指定すると本文の項目も返す'),
    },
    async ({ domain } = {}) => {
      try {
        return ok(await listOperations(domain));
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
        };
      }
    },
  );

  server.tool(
    'api_request',
    '任意のルートを直接叩く。専用ツールにも record_* にも無い操作に使う。' +
      'path は /projects/xxx/... のような形式で指定（/api プレフィックスは不要）。' +
      '使う前に list_capabilities で method / path と本文の項目を確認すること。' +
      'APIキーでは、キーの発行・招待・会社の設定・パスワード変更・AIキーの保存・プロジェクトの削除はできない（403）。',
    {
      method: z
        .enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])
        .describe('HTTP メソッド'),
      path: z
        .string()
        .describe('API パス（例: /gap-items/abc123/resolve）。/api プレフィックスは付けない'),
      query: z
        .record(z.union([z.string(), z.number(), z.boolean()]))
        .optional()
        .describe('クエリパラメータ（キー: 値）'),
      body: z.any().optional().describe('リクエストボディ（JSON）。GET/DELETE では通常省略'),
    },
    wrap(({ method, path, query, body }) => call(method, path, { body, query })),
  );

  server.tool(
    'whoami',
    '現在の認証ユーザー情報を取得する（GET /auth/me）。AIDATAFLOW_API_KEY の疎通・権限確認用スモークテスト。' +
      'まず最初にこれを呼んで接続を確認するとよい。',
    {},
    wrap(() => call('GET', '/auth/me')),
  );
}
