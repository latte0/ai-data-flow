import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { readLocalFile, saveLocalFile } from './files.mjs';

async function tempDir(t) {
  const dir = await mkdtemp(join(tmpdir(), 'brain-pro-mcp-'));
  t.after(() => rm(dir, { recursive: true }));
  return dir;
}

test('手元のファイルを、名前と種類をつけて読む', async (t) => {
  const dir = await tempDir(t);
  await writeFile(join(dir, 'データ.PDF'.normalize('NFD')), 'pdf');
  const file = await readLocalFile(join(dir, 'データ.PDF'), { maxMb: 4 });
  assert.equal(file.filename, 'データ.PDF'.normalize('NFC'));
  assert.equal(file.mimeType, 'application/pdf');
  assert.equal(file.bytes.toString(), 'pdf');
  await writeFile(join(dir, 'a.unknown'), 'x');
  assert.equal((await readLocalFile(join(dir, 'a.unknown'), { maxMb: 4 })).mimeType, 'application/octet-stream');
});

test('送れないファイルは、理由を日本語で返す', async (t) => {
  const dir = await tempDir(t);
  await writeFile(join(dir, 'big.pdf'), Buffer.alloc(1024 * 1024 + 1));
  await writeFile(join(dir, 'empty.pdf'), '');
  await writeFile(join(dir, '.env'), 'SECRET=1');
  await mkdir(join(dir, '.ssh'));
  await writeFile(join(dir, '.ssh', 'id'), 'x');
  await symlink(join(dir, '.ssh', 'id'), join(dir, 'link.txt'));
  const read = (name, options = { maxMb: 1 }) => readLocalFile(name.startsWith('/') ? name : join(dir, name), options);

  await assert.rejects(readLocalFile('big.pdf', { maxMb: 1 }), /\/ か ~\/ から/);
  await assert.rejects(read('none.pdf'), /見つかりません/);
  await assert.rejects(read(dir), /フォルダ/);
  await assert.rejects(read('empty.pdf'), /空/);
  await assert.rejects(read('big.pdf'), /大きすぎます[\s\S]*1MB/);
  await assert.rejects(read('big.pdf', { maxMb: 4, extensions: ['png', 'jpg'] }), /png \/ jpg/);
  for (const hidden of ['.env', '.ssh/id', 'link.txt']) await assert.rejects(read(hidden), /隠し/);
});

test('保存は、ファイル名でもフォルダでも指定でき、すでにあるファイルは上書きしない', async (t) => {
  const dir = await tempDir(t);
  const saved = await saveLocalFile(join(dir, 'a.txt'), Buffer.from('1'), 'server.txt');
  assert.equal(await readFile(saved.path, 'utf8'), '1');
  assert.equal(saved.size, 1);
  await assert.rejects(saveLocalFile(join(dir, 'a.txt'), Buffer.from('2'), 'server.txt'), /すでに/);
  assert.equal(await readFile(join(dir, 'a.txt'), 'utf8'), '1');

  const inDir = await saveLocalFile(dir, Buffer.from('3'), '見積書.pdf');
  assert.match(inDir.path, /見積書\.pdf$/);
  assert.equal(await readFile(inDir.path, 'utf8'), '3');
});

test('サーバーが返した名前で、指定したフォルダの外や隠しファイルには書かない', async (t) => {
  const dir = await tempDir(t);
  await mkdir(join(dir, 'in'));
  const saved = await saveLocalFile(join(dir, 'in'), Buffer.from('x'), '../../evil.txt');
  assert.match(saved.path, /\/in\/evil\.txt$/);
  for (const name of ['.zshrc', '..', '', undefined]) {
    await assert.rejects(saveLocalFile(join(dir, 'in'), Buffer.from('x'), name), /ファイル名/);
  }
  await assert.rejects(saveLocalFile(join(dir, '.zshrc'), Buffer.from('x')), /隠し/);
  await assert.rejects(saveLocalFile(join(dir, 'none', 'a.txt'), Buffer.from('x')), /フォルダがありません/);
  await assert.rejects(saveLocalFile('a.txt', Buffer.from('x')), /\/ か ~\/ から/);
});
