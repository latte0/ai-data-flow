import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const api = vi.hoisted(() => ({ get: vi.fn(), upsert: vi.fn() }));
vi.mock('@/lib/flow-definition', async (orig) => ({
  ...(await orig<typeof import('@/lib/flow-definition')>()),
  flowDefinitionApi: api,
}));

import { EMPTY_DEFINITION } from '@/lib/flow-definition';
import type { DerivedDefinition } from '@/lib/derive-flow-definition';
import { useFlowDefinitionDraft } from './use-flow-definition-draft';

const NOTHING: DerivedDefinition = {
  doSteps: [],
  trigger: null,
  owner: null,
  system: null,
  input: null,
  output: null,
  nextProcess: null,
};

type Props = { canEdit?: boolean; derived?: DerivedDefinition | null };

async function setup(props: Props = {}, saved: Record<string, unknown> = {}) {
  api.get.mockResolvedValue({ flowId: 'f1', ...EMPTY_DEFINITION, ...saved });
  const onLeaveError = vi.fn();
  const hook = renderHook(() =>
    useFlowDefinitionDraft({
      flowId: 'f1',
      canEdit: props.canEdit ?? true,
      derived: props.derived ?? null,
      onLeaveError,
    }),
  );
  await act(async () => vi.advanceTimersByTimeAsync(0));
  return { ...hook, onLeaveError };
}
const wait = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms));

describe('useFlowDefinitionDraft', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    api.get.mockReset();
    api.upsert.mockReset();
    // サーバは空の手順を落とした定義を返す
    api.upsert.mockImplementation(async (flowId, patch) => ({
      flowId,
      ...EMPTY_DEFINITION,
      ...patch,
    }));
  });
  afterEach(() => vi.useRealTimers());

  it('追加した空の手順は、自動保存されても画面から消えない', async () => {
    const { result } = await setup({}, { doSteps: ['受注を確認'] });
    act(() => result.current.addStep());
    await wait(800);
    expect(api.upsert).toHaveBeenCalledWith(
      'f1',
      expect.objectContaining({ doSteps: ['受注を確認'] }),
    );
    expect(result.current.steps).toEqual(['受注を確認', '']);
  });

  it('保存の応答待ちの間に入力した内容を上書きせず、続けて保存する', async () => {
    let finish!: () => void;
    api.upsert.mockImplementationOnce(
      (flowId, patch) =>
        new Promise((r) => {
          finish = () => r({ flowId, ...EMPTY_DEFINITION, ...patch });
        }),
    );
    const { result } = await setup();
    act(() => result.current.setField('purpose', '在庫'));
    await wait(800);
    act(() => result.current.setField('purpose', '在庫を切らさない'));
    await act(async () => finish());
    expect(result.current.def?.purpose).toBe('在庫を切らさない');
    expect(result.current.savedAt).toBeNull();

    await wait(800);
    expect(api.upsert).toHaveBeenLastCalledWith(
      'f1',
      expect.objectContaining({ purpose: '在庫を切らさない' }),
    );
    expect(result.current.savedAt).not.toBeNull();
  });

  it('入力してすぐ離れても保存する', async () => {
    const { result, unmount } = await setup();
    act(() => result.current.setField('owner', '購買部'));
    unmount();
    await wait(0);
    expect(api.upsert).toHaveBeenCalledTimes(1);
    expect(api.upsert).toHaveBeenCalledWith('f1', expect.objectContaining({ owner: '購買部' }));
  });

  it('保存済みなら離れるときに送り直さない', async () => {
    const { result, unmount } = await setup();
    act(() => result.current.setField('owner', '購買部'));
    await wait(800);
    unmount();
    await wait(0);
    expect(api.upsert).toHaveBeenCalledTimes(1);
  });

  it('離れるときの保存に失敗したら知らせる', async () => {
    const { result, unmount, onLeaveError } = await setup();
    api.upsert.mockRejectedValueOnce(new Error('offline'));
    act(() => result.current.setField('owner', '購買部'));
    unmount();
    await wait(0);
    expect(onLeaveError).toHaveBeenCalledTimes(1);
  });

  it('保存に失敗したら、次に編集するまで自動では送り直さない', async () => {
    api.upsert.mockRejectedValueOnce(new Error('業務定義の保存に失敗しました'));
    const { result } = await setup();
    act(() => result.current.setField('owner', '購買部'));
    await wait(800);
    expect(result.current.saveError).toBe('業務定義の保存に失敗しました');
    await wait(5000);
    expect(api.upsert).toHaveBeenCalledTimes(1);
  });

  describe('フロー図からの提案', () => {
    const derived = { ...NOTHING, doSteps: ['発注'], owner: '購買部', system: '基幹システム' };

    it('空欄にだけ提案を出し、開いただけでは保存しない', async () => {
      const { result, unmount } = await setup({ derived }, { owner: '営業部' });
      expect(result.current.def?.owner).toBe('営業部');
      expect(result.current.def?.system).toBe('基幹システム');
      expect(result.current.steps).toEqual(['発注']);
      expect(result.current.proposed).toEqual(['手順', '使用システム']);
      await wait(5000);
      unmount();
      await wait(0);
      expect(api.upsert).not.toHaveBeenCalled();
    });

    it('保存すると提案も含めて送り、提案の表示を消す', async () => {
      const { result } = await setup({ derived });
      await act(async () => result.current.save());
      expect(api.upsert).toHaveBeenCalledWith(
        'f1',
        expect.objectContaining({ doSteps: ['発注'], system: '基幹システム' }),
      );
      expect(result.current.proposed).toEqual([]);
    });

    it('閲覧のみの利用者には提案を出さず、何があっても送らない', async () => {
      const { result, unmount } = await setup({ derived, canEdit: false });
      expect(result.current.def?.system).toBeNull();
      expect(result.current.proposed).toEqual([]);
      act(() => result.current.setField('owner', 'x'));
      await act(async () => result.current.save());
      await wait(800);
      unmount();
      await wait(0);
      expect(api.upsert).not.toHaveBeenCalled();
    });
  });
});
