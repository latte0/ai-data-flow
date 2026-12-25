/**
 * OpenAPI スペックのキャッシュ
 *
 * 起動時に initOpenApi(apiUrl) を呼ぶと `${apiUrl}/api/docs-json` を fetch してキャッシュする。
 * fetch に失敗してもサーバ自体は起動し、listOperations() / describeRoute() がエラーメッセージ付きで throw するだけ。
 */

let spec = null;
let loadError = null;
let loading = null;

export function initOpenApi(apiUrl) {
  const base = apiUrl.replace(/\/$/, '');
  loading = (async () => {
    try {
      const res = await fetch(`${base}/api/docs-json`);
      if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
      spec = await res.json();
      loadError = null;
    } catch (err) {
      loadError = err instanceof Error ? err : new Error(String(err));
      spec = null;
    }
  })();
  return loading;
}

async function loadedSpec() {
  if (loading) await loading;
  if (!spec) {
    throw new Error(
      `OpenAPI スペックを取得できていません（${loadError ? loadError.message : '未初期化'}）。` +
        'バックエンド（/api/docs-json）が起動しているか確認してください。',
    );
  }
  return spec;
}

const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

function resolveSchema(root, schema = {}) {
  if (schema.$ref) return resolveSchema(root, root.components?.schemas?.[schema.$ref.split('/').pop()]);
  if (schema.allOf?.length === 1) return { ...resolveSchema(root, schema.allOf[0]), ...schema, allOf: undefined };
  return schema;
}

function typeText(root, raw, depth) {
  const schema = resolveSchema(root, raw);
  const nullable = schema.nullable ? '|null' : '';
  if (schema.enum) return schema.enum.join('|') + nullable;
  if (schema.type === 'array') return `[${typeText(root, schema.items, depth)}]${nullable}`;
  if (schema.properties && depth < 3) return `{${fieldsText(root, schema, depth + 1)}}${nullable}`;
  return (schema.type ?? 'any') + nullable;
}

/** 本文の項目を "*title: string, kind: A|B" の形にする（* は必須）。 */
function fieldsText(root, raw, depth = 0) {
  const schema = resolveSchema(root, raw);
  const required = new Set(schema.required ?? []);
  return Object.entries(schema.properties ?? {})
    .map(([name, value]) => `${required.has(name) ? '*' : ''}${name}: ${typeText(root, value, depth)}`)
    .join(', ');
}

function operationInputs(root, op) {
  const query = (op.parameters ?? [])
    .filter((p) => p.in === 'query')
    .map((p) => `${p.required ? '*' : ''}${p.name}`)
    .join(', ');
  const content = Object.values(op.requestBody?.content ?? {})[0];
  const body = content ? fieldsText(root, content.schema) : '';
  return { ...(query ? { query } : {}), ...(body ? { body } : {}) };
}

const segments = (path) => path.replace(/^\/api(?=\/)/, '').split('/').filter(Boolean);
const isParam = (segment) => segment.startsWith(':') || segment.startsWith('{');

/**
 * 1ルートの入力（本文・クエリの項目）を返す。ルートが無ければ null。
 * path は "/constraints/:id" でも実際の ID 入りでもよい。
 */
export function describeOperation(root, method, path) {
  const wanted = segments(path);
  let best = null;
  for (const [candidate, ops] of Object.entries(root.paths ?? {})) {
    const op = ops[method.toLowerCase()];
    const parts = segments(candidate);
    if (!op || parts.length !== wanted.length) continue;
    if (!parts.every((part, i) => part === wanted[i] || isParam(part))) continue;
    const score = parts.filter((part) => !isParam(part)).length;
    if (!best || score > best.score) best = { op, score };
  }
  return best && operationInputs(root, best.op);
}

/** describeOperation を、起動時に取得したスペックで行う。 */
export async function describeRoute(method, path) {
  return describeOperation(await loadedSpec(), method, path);
}

/**
 * タグ別に { method, path, summary } を列挙する。絞り込んだときは query / body の項目も付ける。
 * @param {object} root OpenAPI スペック
 * @param {string} [filter] タグ名またはパスの部分一致（大文字小文字無視）
 */
export function groupOperations(root, filter) {
  const needle = filter ? String(filter).toLowerCase() : null;
  const tags = {};
  let total = 0;

  for (const [fullPath, ops] of Object.entries(root.paths ?? {})) {
    // api_request にそのまま渡せるよう /api プレフィックスを剥がす
    const path = fullPath.replace(/^\/api/, '');
    for (const [method, op] of Object.entries(ops)) {
      if (!METHODS.includes(method)) continue;
      for (const tag of op.tags?.length ? op.tags : ['(untagged)']) {
        if (needle && !tag.toLowerCase().includes(needle) && !path.toLowerCase().includes(needle)) continue;
        (tags[tag] ??= []).push({
          method: method.toUpperCase(),
          path,
          summary: op.summary ?? '',
          ...(needle ? operationInputs(root, op) : {}),
        });
        total += 1;
      }
    }
  }

  for (const list of Object.values(tags)) {
    list.sort((a, b) => (a.path === b.path ? a.method.localeCompare(b.method) : a.path.localeCompare(b.path)));
  }

  return { totalOperations: total, tags };
}

/** groupOperations を、起動時に取得したスペックで行う。 */
export async function listOperations(filter) {
  return groupOperations(await loadedSpec(), filter);
}
