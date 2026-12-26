import assert from 'node:assert/strict';
import test from 'node:test';
import { only, run } from '../lib/test-tools.mjs';
import * as chat from './chat_history.mjs';

test('検索・件数の内訳・前後の会話で送り先が変わる', async () => {
  const filter = { q: '納期', platforms: ['line', 'slack'], from: '2026-09-01', hasMedia: true };
  assert.deepEqual(await only(chat, 'chat_history_search', { projectId: 'p1', ...filter, limit: 20 }), [
    'GET', '/projects/p1/chat-history', { query: { ...filter, limit: 20 } },
  ]);
  assert.deepEqual(await only(chat, 'chat_history_search', { projectId: 'p1', view: 'FACETS', ...filter }), [
    'GET', '/projects/p1/chat-history/facets', { query: filter },
  ]);
  assert.deepEqual(await only(chat, 'chat_history_search', { projectId: 'p1', view: 'CONTEXT', messageId: 'm1' }), [
    'GET', '/projects/p1/chat-history/messages/m1/context',
  ]);
  const { calls, text } = await run(chat, 'chat_history_search', { projectId: 'p1', view: 'CONTEXT' });
  assert.deepEqual(calls, []);
  assert.match(text, /messageId/);
});
