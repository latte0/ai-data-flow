import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadOnlyProvider } from '@/components/read-only-context';
import SystemsPage from './page';

const { api, toast } = vi.hoisted(() => ({
  api: { list: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  toast: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useParams: () => ({ projectId: 'p1' }) }));
vi.mock('@/components/io/FeatureSectionIo', () => ({ FeatureSectionIo: () => null }));
vi.mock('@/components/ui/use-toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/lib/masters', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/masters')>()),
  systemApi: api,
  subProjectApi: { list: async () => [] },
}));
vi.mock('@/lib/stakeholders', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/stakeholders')>()),
  adoptionApi: { list: async () => [] },
  listStakeholders: async () => [],
}));

const row = {
  id: 's1',
  projectId: 'p1',
  subProjectId: null,
  name: '受注管理',
  kind: 'TARGET',
  description: '説明',
  order: 0,
};

describe('システムページ', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    api.list.mockResolvedValue([row]);
    render(
      <ReadOnlyProvider value={{ canEdit: true, level: 'EDIT', loading: false }}>
        <SystemsPage />
      </ReadOnlyProvider>,
    );
    await screen.findByDisplayValue('受注管理');
  });
  afterEach(cleanup);

  it('名前の保存・再読込で、入力中の説明を消さない', async () => {
    let finish = () => {};
    api.update.mockImplementation(() => new Promise<void>((r) => (finish = () => r())));
    const name = screen.getByDisplayValue('受注管理');
    fireEvent.change(name, { target: { value: '受注' } });
    fireEvent.blur(name);
    await waitFor(() => expect(api.update).toHaveBeenCalledWith('s1', { name: '受注' }));

    const description = screen.getByDisplayValue('説明') as HTMLInputElement;
    expect(description.disabled).toBe(false);
    fireEvent.change(description, { target: { value: '入力の途中' } });
    api.list.mockResolvedValue([{ ...row, name: '受注' }]);
    await act(async () => finish());

    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));
    // 一覧が作り直されず、同じ入力欄が残っている
    expect(screen.getByDisplayValue('入力の途中')).toBe(description);
  });

  it('手を付けていない説明は、再読込で得た新しい値に変わる', async () => {
    api.update.mockResolvedValue({});
    api.list.mockResolvedValue([{ ...row, name: '受注', description: '別の人が直した説明' }]);
    const name = screen.getByDisplayValue('受注管理');
    fireEvent.change(name, { target: { value: '受注' } });
    fireEvent.blur(name);
    expect(await screen.findByDisplayValue('別の人が直した説明')).toBeTruthy();
  });

  it('保存に失敗したら理由を知らせ、入力を残す', async () => {
    api.update.mockRejectedValue(new Error('システムの更新に失敗しました'));
    const name = screen.getByDisplayValue('受注管理');
    fireEvent.change(name, { target: { value: '受注' } });
    fireEvent.blur(name);
    await waitFor(() => expect(toast).toHaveBeenCalled());
    expect(toast.mock.calls[0][0].description).toBe('システムの更新に失敗しました');
    expect(screen.getByDisplayValue('受注')).toBeTruthy();
  });
});
