import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { EXCLUDED_ROUTES } from './excluded_routes.mjs';
import { FLOW_INFO_KINDS } from './tools/flows.mjs';
import { ANALYSIS_KINDS } from './tools/issues_gaps.mjs';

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

/** 表の中の "PATCH /constraints/:id" の形の文字列を、入れ子をたどって集める。 */
function tableRoutes(value) {
  if (typeof value === 'string') return /^(GET|POST|PUT|PATCH|DELETE) \/\S*$/.test(value) ? [value] : [];
  return value && typeof value === 'object' ? Object.values(value).flatMap(tableRoutes) : [];
}

/** 道具が呼ぶルート。call('GET', `/...`) の直書きと、tools/ が export する表から読む。 */
async function toolRoutes() {
  const dir = new URL('./tools/', import.meta.url);
  const found = [];
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.mjs') || file.endsWith('.test.mjs')) continue;
    const source = readFileSync(new URL(file, dir), 'utf8');
    for (const [, method, path] of source.matchAll(/call\(\s*'(\w+)',\s*[`']([^`']+)[`']/g)) {
      if (!path.includes('_KINDS[')) found.push([`${method} ${path}`, file]); // 表で決まる送り先は下で足す
    }
    for (const route of tableRoutes({ ...(await import(new URL(file, dir))) })) found.push([route, file]);
  }
  for (const path of Object.values(FLOW_INFO_KINDS)) found.push([`GET /business-flows/:id/${path}`, 'flow_info_get']);
  for (const path of Object.values(ANALYSIS_KINDS)) {
    found.push([`GET /projects/:id/${path}`, 'gap_analysis_get'], [`PUT /projects/:id/${path}`, 'gap_analysis_replace']);
  }
  return found.map(([route, where]) => [normalizeRoute(route), where]);
}

const normalizeRoute = (route) => {
  const [method, path] = route.split(/ (.*)/s);
  return `${method} ${normalize(path)}`;
};
const excluded = () => EXCLUDED_ROUTES.flatMap(({ routes }) => routes.map(normalizeRoute));

test('道具が呼ぶルートは、すべてバックエンドにある', async () => {
  const backend = backendRoutes();
  assert.ok(backend.size > 400, `ルートの読み取りに失敗: ${backend.size}件`);
  const used = await toolRoutes();
  assert.ok(used.length > 300, `道具の読み取りに失敗: ${used.length}件`);
  assert.deepEqual(used.filter(([route]) => !backend.has(route)), []);
});

test('バックエンドのルートは、道具・表・入れない一覧のどれかに必ず入っている', async () => {
  const known = new Set([...(await toolRoutes()).map(([route]) => route), ...excluded()]);
  const missing = [...backendRoutes()].filter((route) => !known.has(route));
  assert.deepEqual(missing, [], '道具か表に足すか、理由をつけて excluded_routes.mjs に書いてください');
});

test('入れない一覧は、理由があり、実在するルートだけで、道具と重ならない', async () => {
  const backend = backendRoutes();
  const used = new Set((await toolRoutes()).map(([route]) => route));
  const routes = excluded();
  assert.ok(EXCLUDED_ROUTES.every(({ reason }) => reason));
  assert.deepEqual(routes.filter((route) => !backend.has(route)), [], 'バックエンドに無い');
  assert.deepEqual(routes.filter((route) => used.has(route)), [], '道具でも使っている');
  assert.equal(new Set(routes).size, routes.length, '重複がある');
});
