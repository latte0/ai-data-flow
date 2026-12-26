/**
 * 外部サービスとの連携（一覧・同期・接続テスト・解除）。
 *
 * つなぐ操作と設定の変更は、パスワードやトークンを渡すので道具にしない（画面で行う）。
 * 一覧の応答に鍵は入らない（バックエンドは有無だけを返す）。通知の送り先 URL だけは、
 * URL そのものが鍵を兼ねるサービスがあるので、サイト名だけにして返す。
 */

import { z } from 'zod';
import { wrap } from '../lib/api.mjs';
import { fillRoute } from '../lib/route.mjs';

/** run は「操作 → ルートと本文」。 */
export const CONNECTIONS = {
  GITHUB: {
    label: 'GitHub のリポジトリ',
    list: 'GET /projects/:projectId/github-connections',
    history: 'GET /github-connections/:id/runs',
    delete: 'DELETE /github-connections/:id',
    run: { SYNC: { route: 'POST /github-connections/:id/sync' } },
  },
  DATABASE: {
    label: 'データベース',
    list: 'GET /projects/:projectId/database-connections',
    delete: 'DELETE /database-connections/:id',
    run: { SYNC: { route: 'POST /database-connections/:id/introspect' } },
  },
  TRACKER: {
    label: '課題管理（Backlog・Jira）',
    list: 'GET /projects/:projectId/tracker-connections',
    delete: 'DELETE /tracker-connections/:id',
    run: {
      SYNC: { route: 'POST /tracker-connections/:id/import', body: { mode: 'incremental' } },
      SYNC_ALL: { route: 'POST /tracker-connections/:id/import', body: { mode: 'full' } },
      TEST: { route: 'POST /tracker-connections/:id/test' },
      STOP_RECEIVING: { route: 'POST /tracker-connections/:id/webhook/disable' },
    },
  },
  TASK_WEBHOOK: {
    label: 'タスクの変更を外へ知らせる通知（Webhook）',
    list: 'GET /projects/:projectId/webhooks',
    delete: 'DELETE /webhooks/:id',
    run: { TEST: { route: 'POST /webhooks/:id/test' } },
  },
  CHAT_SOURCE: {
    label: 'チャットなどの活動の受け取り元',
    list: 'GET /projects/:projectId/ipro-webhook-sources',
    delete: 'DELETE /projects/:projectId/ipro-webhook-sources/:id',
    run: {
      STOP_RECEIVING: { route: 'PATCH /projects/:projectId/ipro-webhook-sources/:id', body: { active: false } },
      START_RECEIVING: { route: 'PATCH /projects/:projectId/ipro-webhook-sources/:id', body: { active: true } },
    },
  },
  GOOGLE_DRIVE: {
    label: 'Google ドライブ（プロジェクトに1つ）',
    delete: 'DELETE /projects/:projectId/drive/connection',
  },
};

const kindsWith = (action) => Object.keys(CONNECTIONS).filter((kind) => CONNECTIONS[kind][action]);
const kindSchema = (action) =>
  z.enum(kindsWith(action)).describe(kindsWith(action).map((kind) => `${kind}=${CONNECTIONS[kind].label}`).join(' / '));

/** "https://hooks.example.com/services/xxx" → "https://hooks.example.com/…" */
function siteOnly(url) {
  try {
    return `${new URL(url).origin}/…`;
  } catch {
    return '…';
  }
}

export function registerTools(server, call) {
  server.tool(
    'connection_list',
    '外部サービスとの連携を一覧する（鍵やパスワードは返らない）。つなぐ・設定を変えるのは画面で行う。' +
      'TRACKER と TASK_WEBHOOK は管理者だけが見られる。Google ドライブのファイルは record_list の type=drive_file。',
    {
      projectId: z.string().describe('プロジェクトID'),
      kind: kindSchema('list'),
      historyOf: z.string().optional().describe('GITHUB だけ: 連携のIDを渡すと、一覧の代わりにその同期の履歴（新しい20件）を返す'),
    },
    wrap(async ({ projectId, kind, historyOf }) => {
      const { list, history } = CONNECTIONS[kind];
      if (historyOf) {
        if (!history) throw new Error('同期の履歴を見られるのは GITHUB だけです');
        return call(...fillRoute(history, { id: historyOf }));
      }
      const rows = await call(...fillRoute(list, { projectId }));
      return kind === 'TASK_WEBHOOK' ? rows.map((row) => ({ ...row, targetUrl: siteOnly(row.targetUrl) })) : rows;
    }),
  );

  server.tool(
    'connection_run',
    '連携の同期・接続テスト・受け取りの停止と再開を行う。どれも外部のサービスと通信するか、受け取りを切り替える。' +
      'GITHUB の SYNC はコードを AI に読ませて API・テーブル・ロールを登録する（AI の料金がかかる）。' +
      'DATABASE の SYNC は相手のデータベースの定義を読み、テーブルとカラムを登録・更新する。' +
      'TRACKER の SYNC と SYNC_ALL は課題をタスクに取り込む（戻り値の jobId を ai_job_get で追う）。' +
      'TASK_WEBHOOK の TEST は送り先へ試しの通知を1件送る。',
    {
      kind: kindSchema('run'),
      id: z.string().describe('連携のID（connection_list で調べる）'),
      action: z
        .enum(['SYNC', 'SYNC_ALL', 'TEST', 'STOP_RECEIVING', 'START_RECEIVING'])
        .describe(
          'SYNC=同期（TRACKER は前回からの差分） / SYNC_ALL=全件の取り込み / TEST=接続テスト / ' +
            'STOP_RECEIVING=受け取りを止める（TRACKER を再開するのは画面から） / START_RECEIVING=受け取りの再開。使える組: ' +
            kindsWith('run').map((kind) => `${kind}=${Object.keys(CONNECTIONS[kind].run).join('・')}`).join(' / '),
        ),
      projectId: z.string().optional().describe('CHAT_SOURCE のとき必須: プロジェクトID'),
    },
    wrap(({ kind, action, ...ids }) => {
      const { run } = CONNECTIONS[kind];
      if (!run[action]) throw new Error(`${kind} でできるのは ${Object.keys(run).join('・')} です`);
      const { route, body } = run[action];
      return call(...fillRoute(route, ids), ...(body ? [{ body }] : []));
    }),
  );

  server.tool(
    'connection_delete',
    '外部サービスとの連携を解除する。保存した鍵も消えるので元に戻せず、つなぎ直すには画面で鍵を入れ直す。' +
      '取り込み済みのデータは残るが、同期や受け取りの履歴は消える。消してよいか確かめてから呼ぶ。',
    {
      kind: kindSchema('delete'),
      id: z.string().optional().describe('連携のID（connection_list で調べる。GOOGLE_DRIVE は不要）'),
      projectId: z.string().optional().describe('CHAT_SOURCE と GOOGLE_DRIVE のとき必須: プロジェクトID'),
    },
    wrap(({ kind, ...ids }) => call(...fillRoute(CONNECTIONS[kind].delete, ids))),
  );
}
