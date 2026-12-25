import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useSyncedDraft } from './use-synced-draft';

it('保存済みの値に追従しつつ、入力中の内容は残す', () => {
  const { result, rerender } = renderHook(({ saved }) => useSyncedDraft(saved), {
    initialProps: { saved: '旧' },
  });
  rerender({ saved: '新' });
  expect(result.current[0]).toBe('新');

  act(() => result.current[1]('入力中'));
  rerender({ saved: '別の人の変更' });
  expect(result.current[0]).toBe('入力中');
});
