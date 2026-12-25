import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useBatchedSave } from './use-batched-save';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const setup = () => {
  const save = vi.fn();
  const hook = renderHook(() => useBatchedSave<{ x?: number; w?: number }>(save));
  const sent = () => save.mock.calls.map(([items]) => Object.fromEntries(items));
  return { ...hook, save, sent };
};

describe('useBatchedSave', () => {
  it('操作が止まってから、id ごとに最後の内容をまとめて1回で送る', () => {
    const { result, sent } = setup();
    act(() => {
      result.current.add('a', { x: 1 });
      vi.advanceTimersByTime(500);
      result.current.add('a', { w: 5 });
      result.current.add('b', { x: 2 });
      vi.advanceTimersByTime(500);
    });
    expect(sent()).toEqual([]);
    act(() => void vi.advanceTimersByTime(100));
    expect(sent()).toEqual([{ a: { x: 1, w: 5 }, b: { x: 2 } }]);
  });

  it('待っている間に画面を離れたら、その時点で送る（捨てない・2回送らない）', () => {
    const { result, unmount, sent } = setup();
    act(() => result.current.add('a', { x: 1 }));
    unmount();
    expect(sent()).toEqual([{ a: { x: 1 } }]);
    vi.advanceTimersByTime(2000);
    expect(sent()).toHaveLength(1);
  });

  it('消したものは送らない', () => {
    const { result, save } = setup();
    act(() => {
      result.current.add('a', { x: 1 });
      result.current.discard('a');
      vi.advanceTimersByTime(2000);
    });
    expect(save).not.toHaveBeenCalled();
  });
});
