import { describe, expect, it } from 'vitest';
import { createKeyedQueue } from './keyed-queue';

const deferred = () => {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
};

describe('createKeyedQueue', () => {
  it('同じキーの処理は前の完了を待って順番に実行する', async () => {
    const run = createKeyedQueue();
    const first = deferred();
    const log: string[] = [];
    const p1 = run('row-1', async () => {
      log.push('1:start');
      await first.promise;
      log.push('1:end');
    });
    const p2 = run('row-1', async () => {
      log.push('2:start');
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(log).toEqual(['1:start']);
    first.resolve();
    await Promise.all([p1, p2]);
    expect(log).toEqual(['1:start', '1:end', '2:start']);
  });

  it('別のキーは待たずに実行する', async () => {
    const run = createKeyedQueue();
    const first = deferred();
    const p1 = run('row-1', () => first.promise);
    await expect(run('row-2', async () => 'ok')).resolves.toBe('ok');
    first.resolve();
    await p1;
  });

  it('前の処理が失敗しても次の処理は実行する', async () => {
    const run = createKeyedQueue();
    const p1 = run('row-1', async () => {
      throw new Error('失敗');
    });
    const p2 = run('row-1', async () => 'next');
    await expect(p1).rejects.toThrow('失敗');
    await expect(p2).resolves.toBe('next');
  });
});
