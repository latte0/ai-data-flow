/** README の一覧と index.mjs の登録が、道具の実物とずれていないことを確かめる。 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { RECORD_ACTIONS, RECORD_TYPES } from './tools/records.mjs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const modules = readdirSync(new URL('./tools/', import.meta.url)).filter((f) => f.endsWith('.mjs') && !f.endsWith('.test.mjs'));

async function toolNames() {
  const names = [];
  for (const file of modules) {
    (await import(`./tools/${file}`)).registerTools({ tool: (name) => names.push(name) }, async () => {});
  }
  return names;
}

test('道具のファイルはすべて index.mjs に登録され、名前は重ならない', async () => {
  const index = read('./index.mjs');
  assert.deepEqual(modules.filter((file) => !index.includes(`'./tools/${file}'`)), []);
  const names = await toolNames();
  assert.deepEqual(names.filter((name, i) => names.indexOf(name) !== i), []);
});

test('README に、すべての道具と record の種類が載っていて、件数も合っている', async () => {
  const readme = read('./README.md');
  const names = await toolNames();
  const listed = [...names, ...Object.keys(RECORD_TYPES), ...Object.keys(RECORD_ACTIONS)];
  assert.deepEqual(listed.filter((name) => !readme.includes(`\`${name}\``)), []);
  assert.ok(readme.includes(`ツールは全部で ${names.length} 個`), `README の件数を ${names.length} 個に直してください`);
});
