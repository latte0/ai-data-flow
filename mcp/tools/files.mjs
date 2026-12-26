/**
 * ファイルの受け渡し（手元のファイルを送る・手元に保存する）。
 *
 * 受け入れる大きさと種類はバックエンドのコントローラに合わせている。
 * 送る前に全部のファイルを確かめ、1つでも送れないものがあれば何も送らない。
 */

import { createHash } from 'node:crypto';
import { z } from 'zod';
import { wrap } from '../lib/api.mjs';
import { appendFile, checkLocalFile, readLocalFile, saveLocalFile } from '../lib/files.mjs';
import { fillRoute } from '../lib/route.mjs';

const IMAGES = ['png', 'jpg', 'jpeg', 'webp', 'gif'];
const ATTACHMENT_HINT = '大きいファイルは画面から登録してください';

/** target は targetId の意味、targetField は targetId を本文に入れるときの項目名。 */
export const UPLOAD_TARGETS = {
  PROJECT: { label: 'プロジェクトの資料ファイル', route: 'POST /projects/:projectId/attachments' },
  PHASE: { label: 'フェーズの添付', target: 'フェーズID', route: 'POST /projects/:projectId/phases/:targetId/attachments' },
  TASK: { label: 'タスクの添付', target: 'タスクID', route: 'POST /tasks/:targetId/attachments' },
  FLOW: { label: '業務フローの添付', target: 'フローID', route: 'POST /business-flows/:targetId/attachments' },
  INFORMATION_TYPE: { label: '情報種別の帳票', target: '情報種別ID', route: 'POST /information-types/:targetId/attachments' },
  SCREEN_IMAGE: {
    label: '画面一覧の画面の画像',
    target: '画面ID',
    targetField: 'screenId',
    caption: true,
    extensions: IMAGES,
    route: 'POST /projects/:projectId/screen-images',
  },
  PAGE_SCREENSHOT: {
    label: '画面のスクリーンショット',
    target: '画面のパス。例: /orders/new',
    targetField: 'slug',
    caption: true,
    extensions: [...IMAGES, 'svg'],
    route: 'POST /projects/:projectId/page-screenshots/upload',
  },
  INGESTION: {
    label: 'ナレッジに取り込むファイル（戻り値をそのまま knowledge_ingest_start の files に渡す）',
    field: 'files',
    maxMb: 50,
    hint: '約4.5MBを超えるものは本番では受け取れないので、画面で資料ファイルに登録し、ATTACHMENT として取り込んでください',
    route: 'POST /projects/:projectId/ingestion-uploads',
  },
};

export const DOWNLOAD_ROUTES = {
  ATTACHMENT: 'GET /attachments/:id/file',
  SCREEN_IMAGE: 'GET /screen-images/:id/file',
  EXTERNAL_MATERIAL: 'GET /projects/:projectId/external-materials/:id/download-url',
};

const localPath = (what) => z.string().describe(`${what}（この Mac の中の場所。/ か ~/ から始める）`);

/** 大きさの理由で断られたときは、どうすればよいかを添える。 */
async function withSizeHint(hint, action) {
  try {
    return await action();
  } catch (error) {
    if (error.status === 413) throw new Error(`大きすぎて受け取れません。${hint}`);
    if (/大きすぎます/.test(error.message)) throw new Error(`${error.message}\n${hint}`);
    throw error;
  }
}

/** 期限つきの URL を直接読み書きする。別のサイトなので API キーは送らない。 */
async function storage(url, init) {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`ファイルの保管場所が HTTP ${res.status} を返しました。期限切れのことがあるので、もう一度試してください`);
  return res;
}

export function registerTools(server, call) {
  server.tool(
    'file_upload',
    '手元のファイルを Brain Pro に登録する。1つ 4MB まで（INGESTION は 50MB まで）。送る前に全部を確かめ、送れないものがあれば何も送らない。' +
      '隠しファイル（. で始まる名前）は送れない。',
    {
      target: z
        .enum(Object.keys(UPLOAD_TARGETS))
        .describe('つける相手。' + Object.entries(UPLOAD_TARGETS).map(([key, { label }]) => `${key}=${label}`).join(' / ')),
      paths: z.array(localPath('ファイルの場所')).min(1).max(50).describe('送るファイル'),
      projectId: z.string().optional().describe('プロジェクトID（TASK・FLOW・INFORMATION_TYPE 以外で必須）'),
      targetId: z
        .string()
        .optional()
        .describe(
          'つける相手のID。必要なもの: ' +
            Object.entries(UPLOAD_TARGETS).flatMap(([key, { target }]) => (target ? [`${key}=${target}`] : [])).join(' / '),
        ),
      caption: z.string().optional().describe('画像の説明（SCREEN_IMAGE と PAGE_SCREENSHOT だけ）'),
    },
    wrap(async ({ target, paths, caption, ...ids }) => {
      const spec = UPLOAD_TARGETS[target];
      const { field = 'file', maxMb = 4, hint = ATTACHMENT_HINT } = spec;
      if (spec.target && !ids.targetId) throw new Error(`${target} には targetId（${spec.target}）が必要です`);
      if (caption !== undefined && !spec.caption) throw new Error(`${target} には caption を付けられません`);
      const [method, route] = fillRoute(spec.route, ids);
      const limits = { maxMb, extensions: spec.extensions };
      await withSizeHint(hint, () => Promise.all(paths.map((path) => checkLocalFile(path, limits))));

      const uploaded = [];
      const failed = [];
      for (const path of paths) {
        try {
          const body = appendFile(new FormData(), field, await readLocalFile(path, limits));
          if (spec.targetField) body.append(spec.targetField, ids.targetId);
          if (caption !== undefined) body.append('caption', caption);
          const result = await withSizeHint(hint, () => call(method, route, { body }));
          uploaded.push(...(target === 'INGESTION' ? result.uploads.map((u) => ({ sourceType: 'UPLOAD', ...u })) : [result]));
        } catch (error) {
          failed.push({ path, error: error.message });
        }
      }
      if (uploaded.length === 0) throw new Error(failed.map(({ path, error }) => `${path}: ${error}`).join('\n'));
      return { uploaded, ...(failed.length ? { failed } : {}) };
    }),
  );

  server.tool(
    'file_download',
    'Brain Pro にあるファイルを手元に保存する。すでにあるファイルは上書きしない。' +
      '外部リンクとして登録した資料は本体が無いので保存できない（record_list の type=attachment の url を見る）。',
    {
      kind: z
        .enum(Object.keys(DOWNLOAD_ROUTES))
        .describe('ATTACHMENT=資料ファイル・添付 / SCREEN_IMAGE=画面一覧の画像 / EXTERNAL_MATERIAL=LINE・Slack から登録した資料'),
      id: z.string().describe('ファイルのID'),
      projectId: z.string().optional().describe('EXTERNAL_MATERIAL のとき必須: プロジェクトID'),
      savePath: localPath('保存先。ファイル名まで書くか、フォルダだけ書いて元の名前で保存する'),
    },
    wrap(async ({ kind, savePath, ...ids }) => {
      const [method, path] = fillRoute(DOWNLOAD_ROUTES[kind], ids);
      if (kind !== 'EXTERNAL_MATERIAL') {
        const { bytes, filename } = await call(method, path, { as: 'file' });
        return saveLocalFile(savePath, bytes, filename);
      }
      const { downloadUrl } = await call(method, path);
      const res = await storage(downloadUrl);
      return saveLocalFile(savePath, Buffer.from(await res.arrayBuffer()));
    }),
  );

  server.tool(
    'task_import_excel_ai',
    '手元の Excel（.xlsx / .xls、4MB まで）を AI に読ませ、大項目・中項目などの階層を読み取ってタスクをまとめて作る。' +
      '確認なしで登録され、同じ Excel をもう一度送ると二重に作られる。AI の料金がかかる。' +
      'Backlog・Jira から書き出した CSV は task_import_csv を使う。',
    {
      projectId: z.string().describe('プロジェクトID'),
      path: localPath('Excel ファイルの場所'),
      instructions: z.string().optional().describe('AI への指示（例: 「大分類」の列をエピックにする）'),
    },
    wrap(async ({ projectId, path, instructions }) => {
      const body = appendFile(new FormData(), 'file', await readLocalFile(path, { maxMb: 4, extensions: ['xlsx', 'xls'] }));
      if (instructions) body.append('instructions', instructions);
      return call('POST', `/projects/${projectId}/tasks/import-excel-ai`, { body });
    }),
  );

  server.tool(
    'external_material_import',
    'LINE・Slack で受け取った資料（PDF / PPTX、50MB まで）を、どの発言のファイルかと一緒に登録し、ナレッジに取り込む。' +
      '同じ発言の同じファイルを送り直しても二重に登録されない。経過は record_get の type=external_material で見る。' +
      '読み取りに AI を使うので料金がかかる。ふつうの資料は file_upload を使う。',
    {
      projectId: z.string().describe('プロジェクトID'),
      path: localPath('PDF か PPTX の場所'),
      sourcePlatform: z.enum(['line', 'slack']).describe('受け取ったサービス'),
      sourceChannelId: z.string().describe('トークルーム・チャンネルのID'),
      sourceMessageId: z.string().describe('発言のID'),
      sourceFileId: z.string().describe('ファイルのID'),
    },
    wrap(async ({ projectId, path, ...source }) => {
      const file = await readLocalFile(path, { maxMb: 50, extensions: ['pdf', 'pptx'] });
      const { importId, upload } = await call('POST', `/projects/${projectId}/external-materials/prepare`, {
        body: {
          idempotencyKey: Object.values(source).join(':'),
          ...source,
          filename: file.filename,
          mimeType: file.mimeType,
          size: file.bytes.length,
          contentSha256: createHash('sha256').update(file.bytes).digest('hex'),
        },
      });
      // upload が無いのは、前に本体まで届いているとき。
      if (upload) await storage(upload.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.mimeType }, body: file.bytes });
      return call('POST', `/projects/${projectId}/external-materials/${importId}/finalize`);
    }),
  );
}
