import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { FLOW_INFO_KINDS } from './tools/flows.mjs';
import { ANALYSIS_KINDS } from './tools/issues_gaps.mjs';
import { RECORD_LINKS, RECORD_TYPES } from './tools/records.mjs';

/** バックエンドのコントローラから "PATCH /constraints/*" の形で全ルートを読む。 */
function backendRoutes() {
  const dir = new URL('../backend/src/presentation/controllers/', import.meta.url);
  const routes = new Set();
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.controller.ts')) continue;
    const source = readFileSync(new URL(file, dir), 'utf8');
    let prefix = '';
    for (const [, controller, method, path] of source.matchAll(
      /@(?:Controller\((?:'([^']*)')?\)|(Get|Post|Put|Patch|Delete)\((?:\s*'([^']*)',?\s*)?\))/g,
    )) {
      if (!method) prefix = controller ?? '';
      else routes.add(`${method.toUpperCase()} ${normalize(`/${prefix}/${path ?? ''}`)}`);
    }
  }
  return routes;
}

const normalize = (path) =>
  path.split('?')[0].replace(/\/+/g, '/').replace(/\/$/, '').replace(/:\w+|\$\{[^}]*\}+/g, '*');

function assertExists(routes, method, path, where) {
  assert.ok(routes.has(`${method} ${normalize(path)}`), `${where}: ${method} ${path} がバックエンドにありません`);
}

test('ツールが呼ぶルートはすべてバックエンドにある', () => {
  const routes = backendRoutes();
  assert.ok(routes.size > 400, `ルートの読み取りに失敗: ${routes.size}件`);

  const dir = new URL('./tools/', import.meta.url);
  let checked = 0;
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.mjs') || file.endsWith('.test.mjs')) continue;
    const source = readFileSync(new URL(file, dir), 'utf8');
    for (const [, method, path] of source.matchAll(/call\(\s*'(\w+)',\s*[`']([^`']+)[`']/g)) {
      if (path.includes('_KINDS[')) continue; // 表で決まる送り先は下で確かめる
      assertExists(routes, method, path, file);
      checked += 1;
    }
  }
  assert.ok(checked > 100);

  for (const path of Object.values(FLOW_INFO_KINDS)) {
    assertExists(routes, 'GET', `/business-flows/:flowId/${path}`, 'flow_info_get');
  }
  for (const path of Object.values(ANALYSIS_KINDS)) {
    assertExists(routes, 'GET', `/projects/:projectId/${path}`, 'gap_analysis_get');
    assertExists(routes, 'PUT', `/projects/:projectId/${path}`, 'gap_analysis_replace');
  }
  for (const [type, def] of Object.entries(RECORD_TYPES)) {
    for (const action of ['list', 'get', 'create', 'update', 'delete']) {
      if (def[action]) assertExists(routes, ...def[action].split(' '), `record ${type}.${action}`);
    }
  }
  for (const [type, link] of Object.entries(RECORD_LINKS)) {
    assertExists(routes, ...link.route.split(' '), `link ${type}`);
  }
});
