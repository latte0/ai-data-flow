import assert from 'node:assert/strict';
import test from 'node:test';
import { z } from 'zod';
import { registerTools } from './risks_stakeholders.mjs';

function setup() {
  const tools = new Map();
  const calls = [];
  const server = {
    tool: (name, _description, schema, handler) => tools.set(name, { schema: z.object(schema), handler }),
  };
  registerTools(server, async (...args) => calls.push(args));
  // 実際の MCP サーバと同じく、スキーマを通してからハンドラへ渡す。
  const run = (name, args) => tools.get(name).handler(tools.get(name).schema.parse(args));
  return { calls, run };
}

test('リスクの項目は null で空に戻せる（省略した項目は送らない）', async () => {
  const { calls, run } = setup();
  const body = { categoryId: null, subProjectId: null, ownerStakeholderId: null, probabilityScore: null, deadline: null };
  await run('risk_update', { id: 'r1', ...body });
  assert.deepEqual(calls, [['PATCH', '/risks/r1', { body }]]);
});

test('リスクの洗い出しは、候補を返す API を呼ぶだけで登録しない', async () => {
  const { calls, run } = setup();
  await run('risk_suggest', { projectId: 'p1', focus: '移行', count: 5 });
  assert.deepEqual(calls, [['POST', '/projects/p1/risks/suggest', { body: { focus: '移行', count: 5 } }]]);
});

test('会議の記録から洗い出す・自動の点検・空欄の案・見直しは、それぞれの API を呼ぶ', async () => {
  const { calls, run } = setup();
  await run('risk_suggest', { projectId: 'p1', meetingOccurrenceId: 'm1' });
  await run('risk_suggest', { projectId: 'p1', meetingText: '担当が足りない' });
  await run('risk_signs', { projectId: 'p1' });
  await run('risk_fill', { projectId: 'p1' });
  await run('risk_review', { id: 'r1', result: 'GREW' });
  await run('risk_create', { projectId: 'p1', event: '遅れる', signKey: 'task-overdue' });
  assert.deepEqual(calls, [
    ['POST', '/projects/p1/risks/suggest', { body: { meetingOccurrenceId: 'm1' } }],
    ['POST', '/projects/p1/risks/suggest', { body: { meetingText: '担当が足りない' } }],
    ['GET', '/projects/p1/risks/signs'],
    ['POST', '/projects/p1/risks/fill'],
    ['POST', '/risks/r1/review', { body: { result: 'GREW' } }],
    ['POST', '/projects/p1/risks', { body: { event: '遅れる', signKey: 'task-overdue' } }],
  ]);
});
