import assert from 'node:assert/strict';
import test from 'node:test';
import { registerTools } from './inquiries.mjs';

function setup() {
  const tools = new Map();
  const calls = [];
  registerTools(
    { tool: (name, _description, _schema, handler) => tools.set(name, handler) },
    async (...args) => {
      calls.push(args);
      return {};
    },
  );
  return { calls, run: (name, args) => tools.get(name)(args) };
}

test('一覧の条件は、カンマ区切りの1つの値で送る', async () => {
  const { calls, run } = setup();
  await run('inquiry_list', { projectId: 'p1', kind: ['QUESTION', 'FEEDBACK'], department: '営業部', overdue: true });
  await run('decision_list', { projectId: 'p1', status: ['ACTIVE'] });
  const [[, path, { query }], [, decisionPath, decision]] = calls;
  assert.equal(path, '/projects/p1/inquiries');
  assert.deepEqual(JSON.parse(JSON.stringify(query)), { department: '営業部', kind: 'QUESTION,FEEDBACK', overdue: true });
  assert.equal(decisionPath, '/projects/p1/decisions');
  assert.equal(decision.query.status, 'ACTIVE');
});

test('回答からの作成と、まとめての作成', async () => {
  const { calls, run } = setup();
  await run('decision_create_from_inquiry', { projectId: 'p1', inquiryId: 'i1', reason: 'x' });
  await run('decision_create_bulk', { projectId: 'p1', items: [{ title: 'a' }] });
  assert.deepEqual(calls, [
    ['POST', '/projects/p1/decisions', { body: { inquiryId: 'i1', reason: 'x' } }],
    ['POST', '/projects/p1/decisions/bulk', { body: { items: [{ title: 'a' }] } }],
  ]);
});
