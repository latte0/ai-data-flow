/**
 * 日次ダイジェスト。
 *
 * Chat/メール/Drive更新などの生ログを、その日の人間可読な要約として1件記録する置き場。
 * 要約そのものはエージェント（呼び出し側）が作る。brain-proは「置き場＋横断検索・権限」を担う。
 * projectId + date で一意（1プロジェクト・1日につき1件。同じ日に作り直したいときは
 * daily_digest_list で既存分の id を調べ、record_update（type=daily_digest）を使う）。
 */

import { z } from 'zod';
import { wrap } from '../lib/api.mjs';

export function registerTools(server, call) {
  server.tool(
    'daily_digest_list',
    'プロジェクトの日次ダイジェスト一覧を取得する（日付の新しい順）。fromDate/toDateで期間を絞り込める。',
    {
      projectId: z.string().describe('プロジェクトID'),
      fromDate: z.string().optional().describe('絞り込み開始日（ISO文字列。例: 2026-09-01）'),
      toDate: z.string().optional().describe('絞り込み終了日（ISO文字列。例: 2026-09-08）'),
    },
    wrap(({ projectId, fromDate, toDate }) =>
      call('GET', `/projects/${projectId}/daily-digests`, {
        query: { fromDate, toDate },
      }),
    ),
  );

  server.tool(
    'daily_digest_create',
    'その日の日次ダイジェストを作成する。projectId + date で一意なので、' +
      '同じ日の分が既にある場合は409エラーになる（daily_digest_listで確認し、' +
      '更新したいときは record_update の type=daily_digest を使う）。',
    {
      projectId: z.string().describe('プロジェクトID'),
      date: z.string().describe('対象日（YYYY-MM-DD。日時を渡すと日本時間の日付になる。例: 2026-09-08）'),
      title: z.string().optional().describe('タイトル'),
      content: z.string().describe('ダイジェスト本文（要約）'),
      sources: z
        .string()
        .optional()
        .describe('出典メモ（例: Chat 5スペース・Drive更新・メール）'),
      sourceLinks: z
        .array(z.string())
        .optional()
        .describe('元の情報リソースへのリンク（URL文字列。複数可）'),
    },
    wrap(({ projectId, ...body }) =>
      call('POST', `/projects/${projectId}/daily-digests`, { body }),
    ),
  );
}
