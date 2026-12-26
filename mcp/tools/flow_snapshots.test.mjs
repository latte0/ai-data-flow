import assert from 'node:assert/strict';
import test from 'node:test';
import { run } from '../lib/test-tools.mjs';
import * as snapshots from './flow_snapshots.mjs';

/** GET /business-flows/:id の応答（表示用の項目も混ざっている）。 */
const flow = {
  id: 'f1',
  name: '受注',
  laneHeights: { r1: 200 },
  nodes: [
    {
      id: 'n1', flowId: 'f1', type: 'PROCESS', label: '受注登録', positionX: 1, positionY: 2, order: 0, description: '説明',
      roleId: 'r1', role: { id: 'r1', name: '営業' }, childFlow: null, hasChildFlow: false, metadata: { a: 1 },
      informationLinks: [{ id: 'l1', nodeId: 'n1', informationTypeId: 'i1', direction: 'INPUT', order: 0, informationType: {} }],
      screens: [{ slug: '/orders', label: '受注', images: [] }],
      links: [{ id: 'k1', nodeId: 'n1', direction: 'OUTPUT', targetFlowId: 'f2', targetFlowName: '出荷', targetNodeId: null, label: null, order: 0 }],
      restoreRefs: { attachments: [] },
    },
  ],
  edges: [
    { id: 'e1', flowId: 'f1', sourceNodeId: 'n1', targetNodeId: 'n1', label: 'OK', informationType: null, apiLinks: [{ apiEndpointId: 'a1', apiEndpoint: {} }] },
  ],
};
const data = {
  nodes: [
    {
      id: 'n1', type: 'PROCESS', label: '受注登録', positionX: 1, positionY: 2, width: null, height: null, order: 0, roleId: 'r1',
      processingTime: null, handledCount: null, supplement: null, metadata: { a: 1 }, childFlowId: null, description: '説明',
      informationLinks: [{ informationTypeId: 'i1', direction: 'INPUT', order: 0 }],
      screens: [{ slug: '/orders', label: '受注' }],
      links: [{ direction: 'OUTPUT', targetFlowId: 'f2', targetNodeId: null, label: null, order: 0 }],
      restoreRefs: { attachments: [] },
    },
  ],
  edges: [
    {
      id: 'e1', sourceNodeId: 'n1', targetNodeId: 'n1', sourceHandle: null, targetHandle: null, label: 'OK', informationTypeId: null,
      pathStyle: null, labelT: null, infoT: null, apiLinks: [{ apiEndpointId: 'a1' }],
    },
  ],
  laneHeights: { r1: 200 },
};
const old = { nodes: [{ id: 'n0', label: '前' }], edges: [], laneHeights: {}, extra: [] };

const respond = async (method, path) => {
  if (method === 'GET' && path === '/business-flows/f1') return flow;
  if (method === 'GET') return [{ id: 's1', seq: 1, label: '前の図', data: old }];
  if (method === 'POST') return { id: 's2', seq: 2, label: 'x', data };
  return { id: 'f1', nodes: [{}], edges: [] };
};

test('いまの図を、画面の Undo と同じ形で控えに残す', async () => {
  const { calls, text } = await run(snapshots, 'flow_snapshot', { flowId: 'f1', action: 'SAVE', label: '打合せ前' }, respond);
  assert.deepEqual(calls, [
    ['GET', '/business-flows/f1'],
    ['POST', '/business-flows/f1/snapshots', { body: { label: '打合せ前', data } }],
  ]);
  assert.deepEqual(JSON.parse(text), { savedSnapshotId: 's2', nodes: 1, edges: 1 });
});

test('戻す前に、いまの図を控えてから、控えの図に置き換える', async () => {
  const { calls, text } = await run(snapshots, 'flow_snapshot', { flowId: 'f1', action: 'RESTORE', snapshotId: 's1' }, respond);
  assert.deepEqual(calls.map(([method, path]) => `${method} ${path}`), [
    'GET /business-flows/f1/snapshots',
    'GET /business-flows/f1',
    'POST /business-flows/f1/snapshots',
    'PUT /business-flows/f1/restore',
  ]);
  assert.deepEqual(calls[3][2], { body: { nodes: old.nodes, edges: [] } });
  assert.deepEqual(JSON.parse(text), { restoredSnapshotId: 's1', savedSnapshotId: 's2', nodes: 1, edges: 0 });
});

test('控えが見つからない・指定が無いときは、何も変えない', async () => {
  for (const [args, message] of [[{ snapshotId: 'none' }, /見つかりません/], [{}, /snapshotId/]]) {
    const { calls, result, text } = await run(snapshots, 'flow_snapshot', { flowId: 'f1', action: 'RESTORE', ...args }, respond);
    assert.equal(result.isError, true);
    assert.match(text, message);
    assert.ok(calls.every(([method]) => method === 'GET'));
  }
});
