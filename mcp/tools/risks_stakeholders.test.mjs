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
