/** テスト用の小さな HTTP サーバー。受け取った要求を requests に残し、テストが終わると止まる。 */
import { createServer } from 'node:http';
import { buffer } from 'node:stream/consumers';

export async function startServer(t, respond) {
  const requests = [];
  const server = createServer(async (req, res) => {
    req.body = await buffer(req);
    requests.push(req);
    res.json = (value) => res.setHeader('Content-Type', 'application/json').end(JSON.stringify(value));
    respond(req, res);
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => new Promise((done) => server.close(done).closeAllConnections()));
  return { url: `http://127.0.0.1:${server.address().port}`, requests };
}
