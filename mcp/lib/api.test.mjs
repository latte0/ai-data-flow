/** 手元に立てた HTTP サーバーで、送り方と受け取り方を確かめる。 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createApiClient } from './api.mjs';
import { startServer } from './test-server.mjs';

test('配列のクエリは同じ名前を繰り返し、空の項目は送らない', async (t) => {
  const api = await startServer(t, (req, res) => res.json({ url: req.url }));
  const call = createApiClient({ apiUrl: api.url, apiKey: 'sk_test' });
  const { url } = await call('GET', '/x', { query: { authors: ['佐藤', 'a,b'], sources: [], q: '', limit: 5 } });
  assert.equal(url, `/api/x?authors=${encodeURIComponent('佐藤')}&authors=a%2Cb&limit=5`);
  assert.equal(api.requests[0].headers['x-api-key'], 'sk_test');
});

test('FormData は multipart のまま送る', async (t) => {
  const api = await startServer(t, (req, res) => res.json({ type: req.headers['content-type'], text: req.body.toString() }));
  const call = createApiClient({ apiUrl: api.url, apiKey: 'sk_test' });
  const form = new FormData();
  form.append('file', new Blob(['abc'], { type: 'text/plain' }), 'メモ.txt');
  const sent = await call('POST', '/up', { body: form });
  assert.match(sent.type, /^multipart\/form-data; boundary=/);
  assert.match(sent.text, /name="file"; filename="メモ\.txt"\r\nContent-Type: text\/plain\r\n\r\nabc/);
});

test('ファイルの取得は、中身と種類と名前を返す', async (t) => {
  const api = await startServer(t, (req, res) => {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent('見積書.pdf')}"`);
    res.end(Buffer.from([0, 255, 1]));
  });
  const call = createApiClient({ apiUrl: api.url, apiKey: 'sk_test' });
  const file = await call('GET', '/attachments/a1/file', { as: 'file' });
  assert.deepEqual([...file.bytes], [0, 255, 1]);
  assert.equal(file.mimeType, 'application/pdf');
  assert.equal(file.filename, '見積書.pdf');
});

test('別のサイトへ転送されたら、APIキーを渡さずに取りに行く', async (t) => {
  const storage = await startServer(t, (req, res) => res.end('本体'));
  const api = await startServer(t, (req, res) => {
    if (req.url === '/api/here') {
      res.statusCode = 302;
      res.setHeader('Location', '/api/there');
      return res.end();
    }
    if (req.url === '/api/there') return res.json({ key: req.headers['x-api-key'] });
    res.statusCode = 302;
    res.setHeader('Content-Disposition', 'inline; filename="a.txt"');
    res.setHeader('Location', `${storage.url}/blob`);
    return res.end();
  });
  const call = createApiClient({ apiUrl: api.url, apiKey: 'sk_test' });
  const file = await call('GET', '/attachments/a1/file', { as: 'file' });
  assert.equal(file.bytes.toString(), '本体');
  assert.equal(file.filename, 'a.txt');
  assert.equal(storage.requests[0].headers['x-api-key'], undefined);
  assert.deepEqual(await call('GET', '/here'), { key: 'sk_test' }, '同じサーバーの中の転送では送る');
  await assert.rejects(call('POST', '/attachments/a1/file', { body: { a: 1 } }), /別のサイト/);
  assert.equal(storage.requests.length, 1, '本文を別のサイトへ送らない');
});

test('エラーは、状態と理由を添えて返す', async (t) => {
  const api = await startServer(t, (req, res) => {
    res.statusCode = 404;
    res.json({ message: '見つかりません' });
  });
  const call = createApiClient({ apiUrl: api.url, apiKey: 'sk_test' });
  for (const options of [undefined, { as: 'file' }]) {
    await assert.rejects(call('GET', '/x', options), (error) => error.status === 404 && /見つかりません/.test(error.message));
  }
});
