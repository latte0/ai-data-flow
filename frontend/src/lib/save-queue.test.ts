import { describe, expect, it } from 'vitest';
import { createSaveQueue } from './save-queue';

const tick = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('createSaveQueue', () => {
  it('同じ相手への保存は、前の保存が終わってから順に送る', async () => {
    const enqueue = createSaveQueue();
    const log: string[] = [];
    const save = (name: string, ms: number) => async () => {
      log.push(`${name} 開始`);
      await tick(ms);
      log.push(`${name} 完了`);
    };
    await Promise.all([enqueue('m1', save('1回目', 10)), enqueue('m1', save('2回目', 0))]);
    expect(log).toEqual(['1回目 開始', '1回目 完了', '2回目 開始', '2回目 完了']);
  });

  it('別の相手への保存は待たせない', async () => {
    const enqueue = createSaveQueue();
    const log: string[] = [];
    await Promise.all([
      enqueue('m1', async () => { await tick(10); log.push('m1'); }),
      enqueue('m2', async () => { log.push('m2'); }),
    ]);
    expect(log).toEqual(['m2', 'm1']);
  });

  it('失敗は呼び出し元に伝え、次の保存は続ける', async () => {
    const enqueue = createSaveQueue();
    const failed = enqueue('m1', async () => { throw new Error('失敗'); });
    const next = enqueue('m1', async () => undefined);
    await expect(failed).rejects.toThrow('失敗');
    await expect(next).resolves.toBeUndefined();
  });
});
