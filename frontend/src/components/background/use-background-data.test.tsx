import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeDetails, applyCharterPatch } from '@/lib/charter-details';
import { charterApi, type ProjectCharter } from '@/lib/pmbok';
import * as stakeholders from '@/lib/stakeholders';
import { useBackgroundData } from './use-background-data';

vi.mock('@/lib/pmbok', () => ({
  charterApi: { get: vi.fn(), upsert: vi.fn(), related: vi.fn() },
}));
vi.mock('@/lib/stakeholders', async (original) => ({
  ...(await original<typeof stakeholders>()),
  listStakeholders: vi.fn(),
  createStakeholder: vi.fn(),
  updateStakeholder: vi.fn(),
}));

const person = { id: 's1', projectId: 'p1', name: '田中', role: null, influence: null } as stakeholders.Stakeholder;
let saved: ProjectCharter;

beforeEach(() => {
  saved = applyCharterPatch(null, { background: '元の文章' });
  vi.mocked(charterApi.get).mockImplementation(async () => saved);
  vi.mocked(charterApi.upsert).mockImplementation(async (_id, patch) => {
    saved = applyCharterPatch(saved, patch);
    return saved;
  });
  vi.mocked(stakeholders.listStakeholders).mockResolvedValue([person]);
  vi.mocked(stakeholders.updateStakeholder).mockImplementation(async (_id, patch) => ({ ...person, ...patch }) as stakeholders.Stakeholder);
});
afterEach(() => vi.clearAllMocks());

async function setup() {
  const hook = renderHook(() => useBackgroundData('p1'));
  await waitFor(() => expect(hook.result.current.loading).toBe(false));
  return hook.result;
}

describe('useBackgroundData', () => {
  it('変えた項目だけを送る（元の文章を送り直さない）', async () => {
    const r = await setup();
    act(() => r.current.saveCharter('trigger', { details: { background: { trigger: '新' } } }));
    await waitFor(() => expect(r.current.saving).toBe(false));
    expect(charterApi.upsert).toHaveBeenCalledTimes(1);
    expect(charterApi.upsert).toHaveBeenCalledWith('p1', { details: { background: { trigger: '新' } } });
    expect(r.current.charter?.background).toBe('元の文章');
  });

  it('1件ずつ順番に送る（前の保存が終わるまで次を送らない）', async () => {
    const r = await setup();
    let release: () => void = () => {};
    vi.mocked(charterApi.upsert).mockImplementationOnce(async (_id, patch) => {
      await new Promise<void>((done) => { release = done; });
      saved = applyCharterPatch(saved, patch);
      return saved;
    });
    act(() => {
      r.current.saveCharter('purpose', { purpose: 'A' });
      r.current.saveCharter('scopeIn', { scopeIn: 'B' });
    });
    expect(charterApi.upsert).toHaveBeenCalledTimes(1);
    // 送信中でも、入力した値が画面に見えている
    expect(r.current.charter).toMatchObject({ purpose: 'A', scopeIn: 'B' });
    await act(async () => release());
    await waitFor(() => expect(r.current.saving).toBe(false));
    expect(charterApi.upsert).toHaveBeenCalledTimes(2);
    expect(saved).toMatchObject({ purpose: 'A', scopeIn: 'B', background: '元の文章' });
  });

  it('失敗した入力は消さずに残し、ほかの項目は保存を続け、やり直しで保存できる', async () => {
    const r = await setup();
    vi.mocked(charterApi.upsert).mockRejectedValueOnce(new Error('保存に失敗しました'));
    act(() => {
      r.current.saveCharter('purpose', { purpose: '消えては困る文章' });
      r.current.saveCharter('scopeIn', { scopeIn: '通る' });
    });
    await waitFor(() => expect(r.current.saving).toBe(false));
    expect(r.current.error).toContain('保存に失敗しました');
    expect(r.current.unsavedCount).toBe(1);
    expect(r.current.charter?.purpose).toBe('消えては困る文章');
    expect(saved.scopeIn).toBe('通る');

    act(() => r.current.retry());
    await waitFor(() => expect(r.current.unsavedCount).toBe(0));
    expect(saved.purpose).toBe('消えては困る文章');
    expect(r.current.error).toBeNull();
  });

  it('通信が切れているときは、日本語で知らせる', async () => {
    const r = await setup();
    vi.mocked(charterApi.upsert).mockRejectedValueOnce(new TypeError('Failed to fetch'));
    act(() => r.current.saveCharter('purpose', { purpose: 'x' }));
    await waitFor(() => expect(r.current.error).toBe('通信できませんでした'));
    expect(r.current.unsavedCount).toBe(1);
  });

  it('同じ項目をもう一度直したら、古い入力をあとから送って上書きしない', async () => {
    const r = await setup();
    vi.mocked(charterApi.upsert).mockRejectedValueOnce(new Error('失敗'));
    act(() => r.current.saveCharter('purpose', { purpose: '1回目' }));
    await waitFor(() => expect(r.current.saving).toBe(false));
    act(() => r.current.saveCharter('purpose', { purpose: '2回目' }));
    await waitFor(() => expect(r.current.unsavedCount).toBe(0));
    expect(vi.mocked(charterApi.upsert).mock.calls.map((c) => c[1])).toEqual([
      { purpose: '1回目' },
      { purpose: '2回目' },
    ]);
  });

  it('行を消したら、その行の保存待ちの入力は送らない（消した行が戻らない）', async () => {
    const r = await setup();
    vi.mocked(charterApi.upsert).mockRejectedValueOnce(new Error('失敗'));
    act(() => r.current.saveCharter('goals:g1:goal', { details: { purpose: { goals: [{ id: 'g1', goal: 'x' }] } } }));
    await waitFor(() => expect(r.current.saving).toBe(false));
    act(() => r.current.saveCharter('goals:g1', { details: { purpose: { goals: [{ id: 'g1', deleted: true }] } } }));
    await waitFor(() => expect(r.current.unsavedCount).toBe(0));
    expect(normalizeDetails(saved.details).purpose.goals).toEqual([]);
  });

  it('スポンサーの選択に失敗したら、表示を元に戻して知らせる', async () => {
    const r = await setup();
    vi.mocked(charterApi.upsert).mockRejectedValueOnce(new Error('失敗'));
    act(() => r.current.saveCharter('sponsor', { sponsorStakeholderId: 's1' }, { revertOnError: true }));
    expect(r.current.charter?.sponsorStakeholderId).toBe('s1');
    await waitFor(() => expect(r.current.saving).toBe(false));
    expect(r.current.charter?.sponsorStakeholderId).toBeNull();
    expect(r.current.unsavedCount).toBe(0);
    expect(r.current.error).toBeTruthy();
  });

  it('ステークホルダーは既存の API で、変えた項目だけを保存する', async () => {
    const r = await setup();
    act(() => r.current.saveStakeholder('s1', { role: 'PM' }));
    await waitFor(() => expect(r.current.saving).toBe(false));
    expect(stakeholders.updateStakeholder).toHaveBeenCalledWith('s1', { role: 'PM' });
    expect(charterApi.upsert).not.toHaveBeenCalled();
    expect(r.current.stakeholders[0].role).toBe('PM');
  });

  it('保存できていない入力があるときだけ、ページを閉じる前に確かめる', async () => {
    const r = await setup();
    const leave = () => {
      const e = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(leave()).toBe(false);
    vi.mocked(charterApi.upsert).mockRejectedValueOnce(new Error('失敗'));
    act(() => r.current.saveCharter('purpose', { purpose: 'x' }));
    await waitFor(() => expect(r.current.saving).toBe(false));
    expect(leave()).toBe(true);
  });

  it('背景・目的が読めなかったときは、空のページと見分けられる（上書きさせない）', async () => {
    vi.mocked(charterApi.get).mockRejectedValue(new Error('取得に失敗しました'));
    const r = await setup();
    expect(r.current.loadError).toContain('取得に失敗しました');
  });
});
