/**
 * バックグラウンドジョブ（AI生成の非同期化）
 *
 * 重いAI生成は非同期ジョブとして起票（enqueue）し、ai_job_get でポーリングして完了を待つ。
 * 本番では QStash 経由で実行され、ローカルでは enqueue 内で inline 実行される。
 * type 例:
 *  - AI_MERMAID_OBJECTMAP: payload.mermaid（既存の Mermaid）か payload.description（説明文）から
 *    オブジェクト関係性マップに取り込む（永続）。result は { kind:"OBJECT_GRAPH", graph }。
 *  - AI_MERMAID_FLOW: 同じ入力から業務フロー構造を作る（永続せず result に返す）。
 *  - AI_KPI / AI_ISSUE_SUGGEST。
 * RAG の索引は rag_generate（rag.mjs）で起票する。
 */

import { z } from 'zod';
import { wrap } from '../lib/api.mjs';

/** エラーの本文だけを残す（保存されている値は、本文のあとに本文の繰り返しと内部の情報が続く）。 */
const firstLine = (error) => error?.split('\n', 1)[0] ?? null;

/** 送った中身（送り先の URL などを含む）と内部の情報を落とす。 */
function withoutInternals({ payload: _payload, error, attemptRecords = [], ...job }) {
  return {
    ...job,
    error: firstLine(error),
    attemptRecords: attemptRecords.map((attempt) => ({ ...attempt, error: firstLine(attempt.error) })),
  };
}

export function registerTools(server, call) {
  server.tool(
    'ai_job_enqueue',
    '重いAI生成を非同期ジョブとして起票する（enqueue→ai_job_get でポーリングして完了を待つ）。' +
      '本番は QStash 経由、ローカルは inline 実行。戻り値は { jobId, status }。' +
      'type と payload: ' +
      'AI_MERMAID_OBJECTMAP は payload.mermaid（既存の Mermaid テキスト）または payload.description（説明文）から、' +
      'オブジェクト関係性マップに取り込む（保存される。result は { kind:"OBJECT_GRAPH", graph }）。' +
      'AI_MERMAID_FLOW は payload.mermaid または payload.description から業務フロー構造を作る' +
      '（保存はせず result に返す。payload.flowKind で ASIS / TOBE を指定できる）。' +
      'どちらも mermaid と description の両方が無いと FAILED になる。' +
      'フローにそのまま保存したいときは flow_mermaid_import を使う。' +
      'AI_KPI は payload.category（BUSINESS|AI_QUALITY）等で KPI 生成。' +
      'AI_ISSUE_SUGGEST は payload.context（IssueNodeSuggestContext 相当）でイシュー候補生成。' +
      '秘匿情報は payload に入れない。',
    {
      projectId: z.string().describe('プロジェクトID'),
      type: z
        .enum(['AI_MERMAID_OBJECTMAP', 'AI_MERMAID_FLOW', 'AI_KPI', 'AI_ISSUE_SUGGEST'])
        .describe('ジョブ種別'),
      payload: z
        .record(z.any())
        .optional()
        .describe(
          'ジョブ入力。AI_MERMAID_OBJECTMAP/AI_MERMAID_FLOW は { mermaid: "erDiagram\\n ..." } か { description: "..." }。' +
            'AI_KPI は { category, ... }、AI_ISSUE_SUGGEST は { context: {...} }。',
        ),
    },
    wrap(({ projectId, type, payload }) =>
      call('POST', `/projects/${projectId}/ai-jobs`, { body: { type, payload } }),
    ),
  );

  server.tool(
    'ai_job_get',
    '単一ジョブを取得する（ポーリング用）。status が QUEUED/RUNNING/SUCCEEDED/FAILED 等で進捗を確認し、' +
      'SUCCEEDED になったら result を読む。ai_job_enqueue の戻り jobId をここに渡してポーリングする。',
    {
      id: z.string().describe('ジョブID（ai_job_enqueue の戻り jobId）'),
    },
    wrap(({ id }) => call('GET', `/jobs/${id}`)),
  );

  server.tool(
    'ai_jobs_list',
    'プロジェクトの直近ジョブ一覧を新しい順で取得する。status を渡すと、その状態のジョブを試行の記録つきで返す（管理者だけ）。' +
      '失敗したジョブのやり直しは record_action の type=job_retry。',
    {
      projectId: z.string().describe('プロジェクトID'),
      limit: z
        .number()
        .int()
        .optional()
        .describe('取得件数（1〜100、既定 20）'),
      status: z.enum(['QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED']).optional().describe('この状態のジョブだけを見る'),
    },
    wrap(async ({ projectId, limit, status }) => {
      if (!status) return call('GET', `/projects/${projectId}/jobs`, { query: { limit } });
      const jobs = await call('GET', `/projects/${projectId}/batch-jobs`, { query: { status, limit } });
      return jobs.map(withoutInternals);
    }),
  );
}
