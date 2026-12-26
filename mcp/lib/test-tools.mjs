/** 道具を1つだけ登録し、偽の call で動かして、呼んだルートと戻り値を返す（テスト用）。 */
import assert from 'node:assert/strict';
import { z } from 'zod';

export async function run(mod, name, args, respond = async () => ({})) {
  const calls = [];
  let tool;
  mod.registerTools(
    { tool: (n, _d, schema, handler) => n === name && (tool = { schema: z.object(schema), handler }) },
    async (...call) => {
      calls.push(call);
      return respond(...call);
    },
  );
  assert.ok(tool, `${name} がありません`);
  const result = await tool.handler(tool.schema.parse(args));
  return { calls, result, text: result.content[0].text };
}

/** 1回だけ呼ばれたことを確かめて、その呼び出しを返す。 */
export async function only(...args) {
  const { calls } = await run(...args);
  assert.equal(calls.length, 1);
  return calls[0];
}
