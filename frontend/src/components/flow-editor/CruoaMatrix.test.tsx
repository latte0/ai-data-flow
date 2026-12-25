import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ get: vi.fn(), save: vi.fn() }));
vi.mock('@/lib/cruoa', () => ({ cruoaApi: api }));

import { ReadOnlyProvider } from '@/components/read-only-context';
import { CruoaMatrix } from './CruoaMatrix';

const roles = [
  { id: 'r1', name: '営業', color: '#000' },
  { id: 'r2', name: '経理', color: '#000' },
];

/** まだ保存していないフローを開いて保存し、送った列を返す。 */
async function saveNewSheet(flowId: string, withRoles: typeof roles) {
  api.save.mockClear();
  const view = render(<CruoaMatrix flowId={flowId} roles={withRoles} />);
  await waitFor(() => expect(screen.queryByText(/まだ情報項目がありません/)).toBeTruthy());
  fireEvent.click(screen.getByRole('button', { name: '保存' }));
  await waitFor(() => expect(api.save).toHaveBeenCalled());
  view.unmount();
  return api.save.mock.calls[0][1].cols as Array<{ id: string; roleId: string | null }>;
}

describe('CruoaMatrix の既定列', () => {
  beforeEach(() => {
    api.get.mockResolvedValue({ cols: [], rows: [], cells: [] });
    api.save.mockResolvedValue({ cols: [], rows: [], cells: [] });
  });

  // 列の id は全フロー共通の主キー。フロー間で重なると 2 つ目の保存が一意制約で失敗する。
  it.each([
    ['ロールあり', roles],
    ['ロールなし（汎用列）', []],
  ])('%s: 別のフローで保存する列と id が重ならない', async (_name, withRoles) => {
    const a = await saveNewSheet('flow-a', withRoles);
    const b = await saveNewSheet('flow-b', withRoles);
    expect(a.length).toBeGreaterThan(0);
    expect(new Set([...a, ...b].map((c) => c.id)).size).toBe(a.length + b.length);
    expect(a.map((c) => c.roleId)).toEqual(b.map((c) => c.roleId));
  });
});

describe('CruoaMatrix の読み込み失敗と閲覧専用', () => {
  it('読み込めなかったときは編集も保存もさせず、もう一度読み込める（空の表で上書きしない）', async () => {
    api.get.mockRejectedValueOnce(new Error('500'));
    const view = render(<CruoaMatrix flowId="f1" roles={roles} />);
    const retry = await screen.findByRole('button', { name: 'もう一度読み込む' });
    expect(screen.queryByRole('button', { name: '保存' })).toBeNull();
    api.get.mockResolvedValueOnce({ cols: [], rows: [{ id: 'x', info: '発注書', order: 0 }], cells: [] });
    fireEvent.click(retry);
    expect(await screen.findByDisplayValue('発注書')).toBeTruthy();
    view.unmount();
  });

  it('ロールの一覧が読み直されても、入力中の内容を捨てない', async () => {
    api.get.mockResolvedValue({ cols: [], rows: [{ id: 'x', info: '発注書', order: 0 }], cells: [] });
    const view = render(<CruoaMatrix flowId="f1" roles={roles} />);
    fireEvent.change(await screen.findByDisplayValue('発注書'), { target: { value: '納品書' } });
    view.rerender(<CruoaMatrix flowId="f1" roles={[...roles]} />);
    expect(await screen.findByDisplayValue('納品書')).toBeTruthy();
    view.unmount();
  });

  it('閲覧専用では、保存も編集もできない', async () => {
    api.get.mockResolvedValue({ cols: [], rows: [{ id: 'x', info: '発注書', order: 0 }], cells: [] });
    const view = render(
      <ReadOnlyProvider value={{ canEdit: false, level: 'VIEW', loading: false }}>
        <CruoaMatrix flowId="f1" roles={roles} />
      </ReadOnlyProvider>,
    );
    const input = (await screen.findByDisplayValue('発注書')) as HTMLInputElement;
    expect(input.matches(':disabled')).toBe(true);
    expect(screen.queryByRole('button', { name: '保存' })).toBeNull();
    view.unmount();
  });
});
