import assert from 'node:assert/strict';
import test from 'node:test';
import { z } from 'zod';
import { RECORD_ACTIONS, RECORD_LINKS, RECORD_TYPES, registerTools } from './records.mjs';

function setup(respond = async () => ({ ok: true })) {
  const tools = new Map();
  const calls = [];
  const server = {
    tool: (name, description, schema, handler) =>
      tools.set(name, { description, schema: z.object(schema), handler }),
  };
  registerTools(
    server,
    async (...args) => {
      calls.push(args);
      return respond(...args);
    },
    async (method, path) => ({ body: `項目 of ${method} ${path}` }),
  );
  const run = (name, args) => tools.get(name).handler(tools.get(name).schema.parse(args));
  return { tools, calls, run };
}

test('種類ごとに正しいルートを更新・削除する', async () => {
  const { calls, run } = setup();
  await run('record_update', { type: 'constraint', id: 'c1', patch: { title: 'x', subProjectId: null } });
  await run('record_update', { type: 'sub_project', id: 's1', patch: { name: '受注' } });
  await run('record_delete', { type: 'requirement', id: 'r1' });
  await run('record_delete', { type: 'column', id: 'c1', parentId: 't1' });
  await run('record_list', { type: 'asis_memo', projectId: 'p1' });
  await run('record_list', { type: 'diagram_element', projectId: 'p1', filter: { diagramId: 'd1' } });
  await run('record_create', { type: 'task_comment', parentId: 't1', data: { body: '確認しました' } });
  await run('record_get', { type: 'image_board', id: 'b1' });
  await run('record_links_set', { type: 'meeting_stakeholders', id: 'm1', ids: ['s1', 's2'] });
  assert.deepEqual(calls, [
    ['PATCH', '/constraints/c1', { body: { title: 'x', subProjectId: null } }],
    ['PUT', '/sub-projects/s1', { body: { name: '受注' } }],
    ['DELETE', '/requirements/r1'],
    ['DELETE', '/tables/t1/columns/c1'],
    ['GET', '/projects/p1/asis-memos', { query: undefined }],
    ['GET', '/projects/p1/diagram-elements', { query: { diagramId: 'd1' } }],
    ['POST', '/tasks/t1/comments', { body: { body: '確認しました' } }],
    ['GET', '/image-boards/b1'],
    ['PUT', '/meetings/m1/stakeholders', { body: { stakeholderIds: ['s1', 's2'] } }],
  ]);
});

test('画面の仕様と、ナレッジ文書の全文を扱える', async () => {
  const { calls, run } = setup();
  await run('record_list', { type: 'screen', projectId: 'p1' });
  await run('record_create', { type: 'screen', projectId: 'p1', data: { code: 'S-01', name: '受注一覧' } });
  await run('record_update', { type: 'screen', id: 's1', patch: { status: 'BUILT' } });
  await run('record_delete', { type: 'screen_image', id: 'i1' });
  await run('record_list', { type: 'knowledge_document', projectId: 'p1' });
  await run('record_get', { type: 'knowledge_document', id: 'd1' });
  assert.deepEqual(calls, [
    ['GET', '/projects/p1/screens', { query: undefined }],
    ['POST', '/projects/p1/screens', { body: { code: 'S-01', name: '受注一覧' } }],
    ['PATCH', '/screens/s1', { body: { status: 'BUILT' } }],
    ['DELETE', '/screen-images/i1'],
    ['GET', '/projects/p1/knowledge/documents', { query: undefined }],
    ['GET', '/knowledge-documents/d1'],
  ]);
});

test('フェーズ・ナレッジの設定・フォルダ・取り込みなども表で扱える', async () => {
  const { calls, run } = setup();
  await run('record_create', { type: 'phase', projectId: 'p1', data: { kind: 'HEARING' } });
  await run('record_get', { type: 'phase', id: 'ph1' });
  await run('record_get', { type: 'charter_related', id: 'p1' });
  await run('record_get', { type: 'screen_link_options', id: 'p1' });
  await run('record_get', { type: 'knowledge_settings', id: 'p1' });
  await run('record_update', { type: 'knowledge_settings', id: 'p1', patch: { ocrEnabled: false } });
  await run('record_get', { type: 'knowledge_folder_delete_preview', projectId: 'p1', id: 'f1' });
  await run('record_create', {
    type: 'knowledge_folder_item', projectId: 'p1', parentId: 'f1', data: { items: [{ itemType: 'RAG', itemId: 'r1' }] },
  });
  await run('record_update', { type: 'knowledge_folder_template', projectId: 'p1', id: 't1', patch: { name: '標準' } });
  await run('record_update', { type: 'knowledge_document_position', id: 'd1', patch: { positionX: 1, positionY: 2 } });
  await run('record_update', { type: 'issue_node_verification', parentId: 't1', id: 'n1', patch: { verification: 'CONFIRMED' } });
  await run('record_update', { type: 'role_lane_height', id: 'r1', patch: { laneHeight: 200 } });
  await run('record_list', { type: 'rag_document', projectId: 'p1', filter: { featureType: 'DFD', limit: 5 } });
  await run('record_list', { type: 'column', parentId: 't1' });
  await run('record_get', { type: 'external_material', projectId: 'p1', id: 'm1' });
  assert.deepEqual(calls, [
    ['POST', '/projects/p1/phases', { body: { kind: 'HEARING' } }],
    ['GET', '/phases/ph1'],
    ['GET', '/projects/p1/charter/related'],
    ['GET', '/projects/p1/screens/link-options'],
    ['GET', '/projects/p1/knowledge/settings'],
    ['PUT', '/projects/p1/knowledge/settings', { body: { ocrEnabled: false } }],
    ['GET', '/projects/p1/knowledge-folders/f1/delete-preview'],
    ['POST', '/projects/p1/knowledge-folders/f1/items', { body: { items: [{ itemType: 'RAG', itemId: 'r1' }] } }],
    ['PATCH', '/projects/p1/knowledge-folder-templates/t1', { body: { name: '標準' } }],
    ['PATCH', '/knowledge-documents/d1/position', { body: { positionX: 1, positionY: 2 } }],
    ['PUT', '/issue-trees/t1/nodes/n1/verification', { body: { verification: 'CONFIRMED' } }],
    ['PUT', '/roles/r1/lane-height', { body: { laneHeight: 200 } }],
    ['GET', '/projects/p1/rag/documents', { query: { featureType: 'DFD', limit: 5 } }],
    ['GET', '/tables/t1/columns', { query: undefined }],
    ['GET', '/projects/p1/external-materials/m1'],
  ]);
});

test('record_action は種類ごとの操作を呼び、data があるときだけ本文を送る', async () => {
  const { calls, run } = setup();
  await run('record_action', { type: 'phase_transition', id: 'ph1', data: { status: 'DONE' } });
  await run('record_action', { type: 'knowledge_folder_template_apply', projectId: 'p1', id: 't1' });
  await run('record_action', { type: 'knowledge_document_extract', id: 'd1' });
  await run('record_action', { type: 'knowledge_document_page_retry', id: 'pg1' });
  await run('record_action', { type: 'ingestion_file_skip', id: 'f1', data: { reason: '対象外' } });
  await run('record_action', { type: 'job_retry', id: 'j1' });
  await run('record_action', { type: 'job_resume', projectId: 'p1', id: 'j1' });
  await run('record_action', { type: 'page_screenshot_import', id: 'p1' });
  assert.deepEqual(calls, [
    ['POST', '/phases/ph1/transition', { body: { status: 'DONE' } }],
    ['POST', '/projects/p1/knowledge-folder-templates/t1/apply'],
    ['POST', '/knowledge-documents/d1/extract'],
    ['POST', '/knowledge-document-pages/pg1/retry'],
    ['POST', '/ingestion-files/f1/skip', { body: { reason: '対象外' } }],
    ['POST', '/jobs/j1/retry'],
    ['POST', '/projects/p1/jobs/j1/resume'],
    ['POST', '/projects/p1/page-screenshots/import'],
  ]);
  const missing = await run('record_action', { type: 'job_resume', id: 'j1' });
  assert.match(missing.content[0].text, /projectId/);
});

test('patch / data が空なら、何も送らずに変更できる項目を返す', async () => {
  const { calls, run } = setup();
  const update = await run('record_update', { type: 'constraint', id: 'c1', patch: {} });
  assert.match(update.content[0].text, /項目 of PATCH \/constraints\/:id/);
  const create = await run('record_create', { type: 'asis_memo', projectId: 'p1', data: {} });
  assert.match(create.content[0].text, /項目 of POST \/projects\/:projectId\/asis-memos/);
  assert.deepEqual(calls, []);
});

test('400 のときは、変更できる項目をエラーに添える', async () => {
  const { run } = setup(async () => {
    throw Object.assign(new Error('HTTP 400 — property foo should not exist'), { status: 400 });
  });
  const result = await run('record_update', { type: 'constraint', id: 'c1', patch: { foo: 1 } });
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /property foo should not exist[\s\S]*項目 of PATCH/);
});

test('必要な ID が無いときは、何が要るかを返して送らない', async () => {
  const { calls, run } = setup();
  const result = await run('record_delete', { type: 'column', id: 'c1' });
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /parentId（テーブルID）/);
  const list = await run('record_list', { type: 'asis_memo' });
  assert.match(list.content[0].text, /projectId/);
  assert.deepEqual(calls, []);
});

test('ID に / を入れても別のルートへは届かない', async () => {
  const { calls, run } = setup();
  await run('record_delete', { type: 'constraint', id: '../projects/p1' });
  assert.deepEqual(calls, [['DELETE', '/constraints/..%2Fprojects%2Fp1']]);
  const dots = await run('record_delete', { type: 'knowledge_folder', projectId: 'p1', id: '..' });
  assert.equal(dots.isError, true);
  assert.equal(calls.length, 1);
});

test('会社・プロジェクト・メンバー・鍵・接続設定は、汎用ツールで変えられない', () => {
  const routes = [
    ...Object.values(RECORD_TYPES).flatMap((t) => [t.list, t.get, t.create, t.update, t.delete]),
    ...Object.values(RECORD_LINKS).map((l) => l.route),
    ...Object.values(RECORD_ACTIONS).map((a) => a.route),
  ].filter(Boolean);
  for (const route of routes) {
    assert.doesNotMatch(
      route,
      /organizations|members|invites|api-keys|api-tokens|user-settings|connections|webhook|^\w+ \/projects\/:\w+$/,
    );
  }
});

test('種類の一覧は説明にも出る', () => {
  const { tools } = setup();
  for (const [type, { label }] of Object.entries(RECORD_ACTIONS)) {
    assert.ok(tools.get('record_action').description.includes(`${type}=${label}`), type);
  }
  for (const [name, action] of [
    ['record_list', 'list'], ['record_get', 'get'], ['record_create', 'create'], ['record_update', 'update'], ['record_delete', 'delete'],
  ]) {
    const text = tools.get(name).description;
    for (const [type, def] of Object.entries(RECORD_TYPES)) {
      if (def[action]) assert.ok(text.includes(`${type}=${def.label}`), `${name}: ${type}`);
    }
  }
});
