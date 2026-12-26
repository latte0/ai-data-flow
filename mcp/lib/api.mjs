/**
 * brain-pro API fetch クライアント
 *
 * createApiClient({ apiUrl, apiKey }) が返す call(method, path, { body, query, as }) は
 * `${apiUrl}/api${path}` を x-api-key 付きで叩く。
 *   - body は JSON で送る。FormData なら multipart のまま送る。
 *   - as: 'file' のときは { bytes, mimeType, filename } を返す（添付などの本体の取得）。
 * エラー時は status とレスポンス JSON の message を含む Error を投げる
 * （ツール側で wrap() が { isError: true, content: [text] } に変換する）。
 */

/**
 * 転送先をたどる。ファイルの本体は別のサイト（保管場所）へ転送されることがあり、
 * fetch に任せると x-api-key まで送ってしまうので、別のサイトには鍵を渡さずに取りに行く。
 */
async function fetchFollowing(url, init) {
  let target = new URL(url);
  let options = { ...init, redirect: 'manual' };
  let disposition = null;
  for (let hop = 0; hop < 5; hop += 1) {
    const res = await fetch(target, options);
    disposition ??= res.headers.get('content-disposition');
    const location = res.headers.get('location');
    if (res.status < 300 || res.status > 399 || !location) return { res, disposition };

    const next = new URL(location, target);
    const upgraded = next.hostname === target.hostname && next.protocol === 'https:';
    if (next.origin !== target.origin && !upgraded) {
      if (options.method !== 'GET') throw new Error(`別のサイト（${next.origin}）へ転送されたので、送るのをやめました`);
      return { res: await fetch(next), disposition };
    }
    target = next;
    if (![307, 308].includes(res.status)) options = { ...options, method: 'GET', body: undefined };
  }
  throw new Error('転送が多すぎます');
}

/** Content-Disposition のファイル名。無い・読めないときは undefined。 */
function filenameOf(disposition) {
  const name = disposition?.match(/filename="([^"]*)"/)?.[1];
  try {
    return name && decodeURIComponent(name);
  } catch {
    return name;
  }
}

export function createApiClient({ apiUrl, apiKey }) {
  const base = apiUrl.replace(/\/$/, '');

  return async function call(method, path, { body, query, as } = {}) {
    let url = `${base}/api${path.startsWith('/') ? path : `/${path}`}`;

    if (query && typeof query === 'object') {
      const qs = new URLSearchParams();
      for (const [k, v] of Object.entries(query)) {
        for (const item of Array.isArray(v) ? v : [v]) {
          if (item === undefined || item === null || item === '') continue;
          qs.append(k, String(item));
        }
      }
      const s = qs.toString();
      if (s) url += (url.includes('?') ? '&' : '?') + s;
    }

    const multipart = body instanceof FormData;
    const { res, disposition } = await fetchFollowing(url, {
      method,
      headers: {
        ...(multipart ? {} : { 'Content-Type': 'application/json' }),
        'x-api-key': apiKey,
      },
      body: body === undefined || multipart ? body : JSON.stringify(body),
    });

    if (res.ok && as === 'file') {
      return {
        bytes: Buffer.from(await res.arrayBuffer()),
        mimeType: res.headers.get('content-type') ?? undefined,
        filename: filenameOf(disposition),
      };
    }

    const text = await res.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }

    if (!res.ok) {
      let message = text;
      if (data && typeof data === 'object' && data.message !== undefined) {
        message = Array.isArray(data.message) ? data.message.join('; ') : String(data.message);
      }
      const err = new Error(`HTTP ${res.status} ${method} ${path} — ${message}`);
      err.status = res.status;
      err.data = data;
      throw err;
    }

    return data;
  };
}

/** ツールの正常レスポンス（JSON を整形して text content にする） */
export function ok(data) {
  return {
    content: [
      {
        type: 'text',
        text: data === null || data === undefined ? '(empty)' : JSON.stringify(data, null, 2),
      },
    ],
  };
}

/** ハンドラを包んで、例外を { isError: true, content: [text] } として返す */
export function wrap(fn) {
  return async (args) => {
    try {
      return ok(await fn(args ?? {}));
    } catch (err) {
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: `Error: ${err instanceof Error ? err.message : String(err)}`,
          },
        ],
      };
    }
  };
}
