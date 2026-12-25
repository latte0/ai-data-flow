/** 引数によって送り先や本文の形が変わるツールの確認。 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { z } from 'zod';
import * as aiSettings from './ai_settings.mjs';
import * as catalog from './catalog.mjs';
import * as flows from './flows.mjs';
import * as issuesGaps from './issues_gaps.mjs';
import * as knowledge from './knowledge.mjs';
import * as meetingDocuments from './meeting_documents.mjs';
import * as tasks from './tasks.mjs';
import * as tobeRequirements from './tobe_requirements.mjs';

async function run(mod, name, args) {
  const calls = [];
  let tool;
  mod.registerTools(
    { tool: (n, _d, schema, handler) => n === name && (tool = { schema: z.object(schema), handler }) },
    async (...call) => {
      calls.push(call);
      return {};
    },
  );
  assert.ok(tool, `${name} がありません`);
  const result = await tool.handler(tool.schema.parse(args));
  return { calls, result };
}

const only = async (...args) => {
  const { calls } = await run(...args);
  assert.equal(calls.length, 1);
  return calls[0];
};

test('AI設定: キー省略で一覧、更新は渡した項目だけを送る', async () => {
  assert.deepEqual(await only(aiSettings, 'ai_prompt_get', { projectId: 'p1' }), ['GET', '/projects/p1/prompts']);
  assert.deepEqual(await only(aiSettings, 'ai_prompt_get', { projectId: 'p1', key: 'rag' }), [
    'GET', '/projects/p1/prompts/rag',
  ]);
  assert.deepEqual(await only(aiSettings, 'ai_prompt_update', { projectId: 'p1', key: 'rag', model: 'claude-haiku-5-5' }), [
    'PUT', '/projects/p1/prompts/rag', { body: { model: 'claude-haiku-5-5' } },
  ]);
});

test('会議: 本文の取得とタブの更新、議事録の作成', async () => {
  assert.deepEqual(await only(meetingDocuments, 'meeting_document_fetch', { id: 'd1' }), [
    'POST', '/meeting-documents/d1/fetch',
  ]);
  assert.deepEqual(await only(meetingDocuments, 'meeting_document_fetch', { id: 'd1', target: 'TABS' }), [
    'POST', '/meeting-documents/d1/google-tabs',
  ]);
  assert.deepEqual(
    await only(meetingDocuments, 'meeting_occurrence_create', { projectId: 'p1', title: '第3回定例', meetingId: 'm1' }),
    ['POST', '/projects/p1/meeting-occurrences', { body: { title: '第3回定例', meetingId: 'm1' } }],
  );
});

test('GAP: 解決と再オープン、分析表の種類ごとの列', async () => {
  assert.deepEqual(await only(issuesGaps, 'gap_status_set', { id: 'g1', status: 'RESOLVED' }), [
    'POST', '/gap-items/g1/resolve',
  ]);
  assert.deepEqual(await only(issuesGaps, 'gap_status_set', { id: 'g1', status: 'OPEN' }), [
    'POST', '/gap-items/g1/reopen',
  ]);
  assert.deepEqual(await only(issuesGaps, 'gap_analysis_get', { projectId: 'p1', kind: 'PARETO' }), [
    'GET', '/projects/p1/analysis-pareto',
  ]);
  assert.deepEqual(
    await only(issuesGaps, 'gap_analysis_replace', { projectId: 'p1', kind: 'LEAK', rows: [{ stage: '受注', passCount: '10' }] }),
    ['PUT', '/projects/p1/analysis-leak', { body: { rows: [{ stage: '受注', passCount: '10' }] } }],
  );
});

test('イシューツリー: ノードをまとめて追加する', async () => {
  const nodes = [{ label: '在庫が合わない' }, { parentIndex: 0, label: '入力漏れ', kind: 'CAUSE' }];
  assert.deepEqual(await only(issuesGaps, 'issue_tree_import_nodes', { treeId: 't1', nodes }), [
    'POST', '/issue-trees/t1/import', { body: { nodes } },
  ]);
});

test('要求: 紐付けの解除は種類で送り先が変わる', async () => {
  assert.deepEqual(await only(tobeRequirements, 'requirement_unlink', { id: 'r1', kind: 'CRUD', mappingId: 'm1' }), [
    'DELETE', '/requirements/r1/link-crud/m1',
  ]);
  assert.deepEqual(await only(tobeRequirements, 'requirement_unlink', { id: 'r1', kind: 'FLOW', mappingId: 'm1' }), [
    'DELETE', '/requirements/r1/link-flow/m1',
  ]);
});

test('タスク: CSVの取り込み元で送り先が変わる', async () => {
  assert.deepEqual(await only(tasks, 'task_import_csv', { projectId: 'p1', source: 'JIRA', csv: 'a,b' }), [
    'POST', '/projects/p1/tasks/import-jira', { body: { csv: 'a,b' } },
  ]);
});

test('フロー: 付随情報の取得、Mermaidまたは説明文からの取り込み', async () => {
  for (const [kind, path] of [
    ['DEFINITION', 'definition'], ['CRUOA', 'cruoa'], ['IO_SUMMARY', 'io-summary'],
    ['CRUD_MAPPINGS', 'crud-mappings'], ['MERMAID', 'mermaid'], ['SNAPSHOTS', 'snapshots'],
  ]) {
    const [method, called] = await only(flows, 'flow_info_get', { flowId: 'f1', kind });
    assert.deepEqual([method, called], ['GET', `/business-flows/f1/${path}`]);
  }
  assert.deepEqual(await only(flows, 'flow_mermaid_import', { id: 'f1', description: '受注を登録する', flowKind: 'ASIS' }), [
    'POST', '/business-flows/f1/import-mermaid', { body: { description: '受注を登録する', flowKind: 'ASIS' } },
  ]);
});

test('カタログ: CRUD込みの一覧と、対象ごとの権限', async () => {
  assert.deepEqual(await only(catalog, 'table_list', { projectId: 'p1' }), ['GET', '/tables/project/p1', { query: undefined }]);
  assert.deepEqual(await only(catalog, 'table_list', { projectId: 'p1', includeColumns: true }), [
    'GET', '/tables/project/p1', { query: { include: 'columns' } },
  ]);
  assert.deepEqual(await only(catalog, 'role_permission_set', { target: 'API', targetId: 'a1', roleId: 'r1', allowed: true }), [
    'PUT', '/api-endpoints/a1/roles/r1', { body: { allowed: true } },
  ]);
  assert.deepEqual(
    await only(catalog, 'role_permission_set', { target: 'STATUS', targetId: 's1', roleId: 'r1', operations: ['C', '承認'] }),
    ['PUT', '/statuses/s1/roles/r1', { body: { operations: ['C', '承認'] } }],
  );
  const { calls, result } = await run(catalog, 'role_permission_set', { target: 'STATUS', targetId: 's1', roleId: 'r1' });
  assert.deepEqual(calls, []);
  assert.match(result.content[0].text, /operations/);
});

test('ナレッジ: 取り込みの再開・中止、ライブラリの絞り込み', async () => {
  assert.deepEqual(await only(knowledge, 'knowledge_batch_control', { batchId: 'b1', action: 'RESUME' }), [
    'POST', '/ingestion-batches/b1/resume',
  ]);
  assert.deepEqual(await only(knowledge, 'knowledge_library_search', { projectId: 'p1', itemTypes: ['RAG', 'CHAT'], limit: 5 }), [
    'GET', '/projects/p1/knowledge-library/search', { query: { itemTypes: 'RAG,CHAT', limit: 5 } },
  ]);
});
