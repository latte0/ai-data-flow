import assert from 'node:assert/strict';
import test from 'node:test';
import { describeOperation, groupOperations } from './openapi.mjs';

const spec = {
  paths: {
    '/api/constraints/{id}': {
      patch: {
        tags: ['制約条件'],
        summary: '制約条件更新',
        requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateConstraintDto' } } } },
      },
      delete: { tags: ['制約条件'], summary: '制約条件削除' },
    },
    '/api/projects/{projectId}/diagram-elements': {
      get: {
        tags: ['図要素'],
        summary: '図要素の一覧',
        parameters: [
          { name: 'projectId', in: 'path', required: true },
          { name: 'diagramId', in: 'query', required: true },
        ],
      },
    },
    '/api/api-endpoints/{id}': {
      put: { requestBody: { content: { 'application/json': { schema: { properties: { method: { type: 'string' } } } } } } },
    },
    '/api/cruoa/{flowId}': {
      put: {
        requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/ReplaceDto' } } } },
      },
    },
  },
  components: {
    schemas: {
      UpdateConstraintDto: {
        required: ['title'],
        properties: {
          title: { type: 'string' },
          kind: { type: 'string', enum: ['CONSTRAINT', 'ASSUMPTION'] },
          subProjectId: { type: 'string', nullable: true },
          tags: { type: 'array', items: { type: 'string' } },
        },
      },
      ReplaceDto: { required: ['cells'], properties: { cells: { type: 'array', items: { $ref: '#/components/schemas/Cell' } } } },
      Cell: { required: ['rowId'], properties: { rowId: { type: 'string' }, value: { type: 'string', nullable: true } } },
    },
  },
};

test('ルートの本文の項目を、必須・選択肢・null 可がわかる形で返す', () => {
  assert.deepEqual(describeOperation(spec, 'PATCH', '/constraints/:id'), {
    body: '*title: string, kind: CONSTRAINT|ASSUMPTION, subProjectId: string|null, tags: [string]',
  });
  assert.deepEqual(describeOperation(spec, 'PUT', '/cruoa/f1'), {
    body: '*cells: [{*rowId: string, value: string|null}]',
  });
  assert.deepEqual(describeOperation(spec, 'GET', '/projects/:projectId/diagram-elements'), { query: '*diagramId' });
  assert.deepEqual(describeOperation(spec, 'DELETE', '/constraints/:id'), {});
  assert.deepEqual(describeOperation(spec, 'PUT', '/api-endpoints/:id'), { body: 'method: string' });
  assert.equal(describeOperation(spec, 'POST', '/nothing'), null);
});

test('絞り込んだときだけ、本文とクエリの項目も一覧に付ける', () => {
  assert.deepEqual(groupOperations(spec, '制約').tags['制約条件'], [
    { method: 'DELETE', path: '/constraints/{id}', summary: '制約条件削除' },
    {
      method: 'PATCH',
      path: '/constraints/{id}',
      summary: '制約条件更新',
      body: '*title: string, kind: CONSTRAINT|ASSUMPTION, subProjectId: string|null, tags: [string]',
    },
  ]);
  const all = groupOperations(spec);
  assert.equal(all.totalOperations, 5);
  assert.ok(Object.values(all.tags).flat().every((op) => !('body' in op)));
});

test('タグ名だけでなくパスでも絞り込める', () => {
  assert.deepEqual(Object.keys(groupOperations(spec, 'diagram-elements').tags), ['図要素']);
});
