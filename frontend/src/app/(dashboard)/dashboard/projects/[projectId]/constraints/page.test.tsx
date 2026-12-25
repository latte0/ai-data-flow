import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadOnlyProvider } from '@/components/read-only-context';
import ConstraintsPage from './page';

const api = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useParams: () => ({ projectId: 'p1' }) }));
vi.mock('@/components/io/FeatureSectionIo', () => ({ FeatureSectionIo: () => null }));
vi.mock('@/lib/masters', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/masters')>()),
  constraintApi: api,
  subProjectApi: { list: async () => [] },
}));

const row = {
  id: 'c1',
  projectId: 'p1',
  title: '題名',
  category: '法令',
  description: '説明',
  kind: 'CONSTRAINT',
  subProjectId: null,
  order: 0,
};
const renderPage = async (canEdit = true) => {
  render(
    <ReadOnlyProvider value={{ canEdit, level: canEdit ? 'EDIT' : 'VIEW', loading: false }}>
      <ConstraintsPage />
    </ReadOnlyProvider>,
  );
  await screen.findByDisplayValue('題名');
};

describe('制約条件ページ', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.list.mockResolvedValue([row]);
    api.create.mockResolvedValue({});
  });

  it('ある項目の保存・再読込で、入力中の別の項目を消さない', async () => {
    let finish = () => {};
    api.update.mockImplementation(() => new Promise<void>((r) => (finish = () => r())));
    await renderPage();

    const title = screen.getByDisplayValue('題名');
    fireEvent.change(title, { target: { value: '新しい題名' } });
    fireEvent.blur(title);
    await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1));

    fireEvent.change(screen.getByDisplayValue('説明'), { target: { value: '入力の途中' } });
    api.list.mockResolvedValue([{ ...row, title: '新しい題名' }]);
    await act(async () => finish());

    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));
    expect(screen.getByDisplayValue('入力の途中')).toBeTruthy();
    expect(screen.getByDisplayValue('新しい題名')).toBeTruthy();
  });

  it('日本語変換を確定する Enter では追加しない', async () => {
    await renderPage();
    const input = screen.getByPlaceholderText(/個人情報は社外に/);
    fireEvent.change(input, { target: { value: 'せいやく' } });
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    expect(api.create).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    expect(api.create).toHaveBeenCalledTimes(1);
  });

  it('閲覧専用でも並べ替えはでき、行の編集だけが無効になる', async () => {
    await renderPage(false);
    expect(screen.getByDisplayValue('題名').matches(':disabled')).toBe(true);
    expect(screen.getByLabelText('この制約条件を削除').matches(':disabled')).toBe(true);
    const sort = screen.getAllByRole('columnheader', { name: /タイトル/ })[0];
    expect(sort.closest('fieldset')).toBeNull();
  });
});
