import assert from 'node:assert/strict';
import test from 'node:test';
import { only, run } from '../lib/test-tools.mjs';
import * as diagrams from './diagrams.mjs';

const positions = [{ id: 'n1', positionX: 10, positionY: 20 }];

test('位置の保存は、図の種類で送り先が変わる', async () => {
  for (const [kind, path] of [
    ['FLOW', '/business-flows/x1/nodes/positions'],
    ['DFD', '/dfd-diagrams/x1/positions'],
    ['OBJECT_MAP', '/projects/x1/data-objects/positions'],
    ['ER', '/projects/x1/er-positions'],
  ]) {
    assert.deepEqual(await only(diagrams, 'diagram_positions_save', { kind, id: 'x1', positions }), ['PUT', path, { body: { positions } }]);
  }
});

test('担当の付け替えと矢印のつなぎ目は、業務フローだけで送れる', async () => {
  const flow = {
    kind: 'FLOW', id: 'f1',
    positions: [{ ...positions[0], roleId: 'r1' }],
    edges: [{ id: 'e1', sourceHandle: 'right', targetHandle: 'left' }],
  };
  const { kind, id, ...body } = flow;
  assert.deepEqual(await only(diagrams, 'diagram_positions_save', flow), ['PUT', '/business-flows/f1/nodes/positions', { body }]);
  for (const extra of [{ edges: flow.edges }, { positions: flow.positions }]) {
    const { calls, text } = await run(diagrams, 'diagram_positions_save', { kind: 'DFD', id: 'd1', positions, ...extra });
    assert.deepEqual(calls, []);
    assert.match(text, /FLOW/);
  }
});

test('図の要素は、足す・変える・消すを1回で送り、ID が無ければ作る', async () => {
  const [method, path, { body }] = await only(diagrams, 'diagram_elements_apply', {
    projectId: 'p1', diagramKind: 'FLOW', diagramId: 'f1',
    elements: [{ type: 'IMAGE', attachmentId: 'a1', positionX: 1 }, { id: 'e1', type: 'IMAGE' }],
    deleteIds: ['e2'],
  });
  assert.deepEqual([method, path], ['POST', '/projects/p1/diagram-elements/ops']);
  const [remove, upsert] = body.ops;
  assert.deepEqual(remove, { type: 'delete', ids: ['e2'] });
  assert.equal(upsert.type, 'upsert');
  assert.match(upsert.elements[0].id, /^[0-9a-f-]{36}$/);
  assert.equal(upsert.elements[1].id, 'e1');
});

test('まるごと置き換えは別のルートへ送り、消す ID とは一緒に使えない', async () => {
  const args = { projectId: 'p1', diagramKind: 'OBJECT_MAP', diagramId: 'p1', elements: [{ id: 'e1' }], replaceImages: true };
  assert.deepEqual(await only(diagrams, 'diagram_elements_apply', args), [
    'PUT', '/projects/p1/diagram-elements/restore',
    { body: { diagramKind: 'OBJECT_MAP', diagramId: 'p1', elements: [{ id: 'e1' }] } },
  ]);
  for (const bad of [
    { ...args, deleteIds: ['e2'] },
    { projectId: 'p1', diagramKind: 'FLOW', diagramId: 'f1' },
    { projectId: 'p1', diagramKind: 'FLOW', diagramId: 'f1', replaceImages: true },
  ]) {
    const { calls, result } = await run(diagrams, 'diagram_elements_apply', bad);
    assert.deepEqual(calls, []);
    assert.equal(result.isError, true);
  }
});
