import assert from 'node:assert/strict';
import test from 'node:test';
import { only, run } from '../lib/test-tools.mjs';
import * as connections from './connections.mjs';

test('連携の一覧と、GitHub の同期の履歴', async () => {
  for (const [kind, path] of [
    ['GITHUB', 'github-connections'], ['DATABASE', 'database-connections'], ['TRACKER', 'tracker-connections'],
    ['TASK_WEBHOOK', 'webhooks'], ['CHAT_SOURCE', 'ipro-webhook-sources'],
  ]) {
    const { calls } = await run(connections, 'connection_list', { projectId: 'p1', kind }, async () => []);
    assert.deepEqual(calls, [['GET', `/projects/p1/${path}`]]);
  }
  assert.deepEqual(await only(connections, 'connection_list', { projectId: 'p1', kind: 'GITHUB', historyOf: 'c1' }), [
    'GET', '/github-connections/c1/runs',
  ]);
  const { calls, text } = await run(connections, 'connection_list', { projectId: 'p1', kind: 'DATABASE', historyOf: 'c1' });
  assert.deepEqual(calls, []);
  assert.match(text, /GITHUB/);
});

test('通知の送り先 URL は、鍵を含むことがあるのでサイト名だけにする', async () => {
  const { text } = await run(connections, 'connection_list', { projectId: 'p1', kind: 'TASK_WEBHOOK' }, async () => [
    { id: 'w1', targetUrl: 'https://hooks.example.com/services/T0/B0/verysecret?token=abc', hasSecret: true },
    { id: 'w2', targetUrl: '壊れたURL', hasSecret: false },
  ]);
  assert.deepEqual(JSON.parse(text), [
    { id: 'w1', targetUrl: 'https://hooks.example.com/…', hasSecret: true },
    { id: 'w2', targetUrl: '…', hasSecret: false },
  ]);
});

test('連携の操作は、種類と操作の組で送り先が決まる', async () => {
  const cases = [
    [{ kind: 'GITHUB', action: 'SYNC' }, ['POST', '/github-connections/c1/sync']],
    [{ kind: 'DATABASE', action: 'SYNC' }, ['POST', '/database-connections/c1/introspect']],
    [{ kind: 'TRACKER', action: 'TEST' }, ['POST', '/tracker-connections/c1/test']],
    [{ kind: 'TRACKER', action: 'SYNC' }, ['POST', '/tracker-connections/c1/import', { body: { mode: 'incremental' } }]],
    [{ kind: 'TRACKER', action: 'SYNC_ALL' }, ['POST', '/tracker-connections/c1/import', { body: { mode: 'full' } }]],
    [{ kind: 'TRACKER', action: 'STOP_RECEIVING' }, ['POST', '/tracker-connections/c1/webhook/disable']],
    [{ kind: 'TASK_WEBHOOK', action: 'TEST' }, ['POST', '/webhooks/c1/test']],
    [{ kind: 'CHAT_SOURCE', action: 'STOP_RECEIVING', projectId: 'p1' }, ['PATCH', '/projects/p1/ipro-webhook-sources/c1', { body: { active: false } }]],
    [{ kind: 'CHAT_SOURCE', action: 'START_RECEIVING', projectId: 'p1' }, ['PATCH', '/projects/p1/ipro-webhook-sources/c1', { body: { active: true } }]],
  ];
  for (const [args, expected] of cases) assert.deepEqual(await only(connections, 'connection_run', { id: 'c1', ...args }), expected);

  const { calls, text } = await run(connections, 'connection_run', { id: 'c1', kind: 'DATABASE', action: 'TEST' });
  assert.deepEqual(calls, []);
  assert.match(text, /DATABASE でできるのは SYNC です/);
});

test('連携の解除', async () => {
  for (const [args, path] of [
    [{ kind: 'GITHUB', id: 'c1' }, '/github-connections/c1'],
    [{ kind: 'DATABASE', id: 'c1' }, '/database-connections/c1'],
    [{ kind: 'TRACKER', id: 'c1' }, '/tracker-connections/c1'],
    [{ kind: 'TASK_WEBHOOK', id: 'c1' }, '/webhooks/c1'],
    [{ kind: 'CHAT_SOURCE', id: 'c1', projectId: 'p1' }, '/projects/p1/ipro-webhook-sources/c1'],
    [{ kind: 'GOOGLE_DRIVE', projectId: 'p1' }, '/projects/p1/drive/connection'],
  ]) {
    assert.deepEqual(await only(connections, 'connection_delete', args), ['DELETE', path]);
  }
  const { calls, text } = await run(connections, 'connection_delete', { kind: 'GITHUB' });
  assert.deepEqual(calls, []);
  assert.match(text, /id/);
});
