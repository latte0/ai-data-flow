import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadOnlyProvider } from '@/components/read-only-context';
import DataSourceLocationsPage from './page';

const { api } = vi.hoisted(() => ({
  api: { list: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn(), approve: vi.fn() },
}));
vi.mock('next/navigation', () => ({ useParams: () => ({ projectId: 'p1' }) }));
vi.mock('@/lib/masters', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/masters')>()),
  dataSourceLocationApi: api,
  subProjectApi: { list: async () => [] },
}));

// 応答のたびに別の配列になる sourceLinks でも、入力中の欄が戻らないことを確かめる
const row = (patch = {}) => ({
  id: 'l1',
  projectId: 'p1',
  subProjectId: null,
  name: '共有ドライブ',
  category: null,
  path: null,
  description: '説明',
  visibility: null,
  freshnessNote: null,
  sourceLinks: ['https://example.com/a'],
  order: 0,
  approvedAt: null,
  approvedByEmail: null,
  approvalStatus: 'DRAFT',
  ...patch,
});

describe('一次データ所在ページ', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.update.mockResolvedValue({});
  });
  afterEach(cleanup);

  it('名前の保存・再読込で、入力中の説明とリンクを消さない', async () => {
    api.list.mockResolvedValue([row()]);
    render(
      <ReadOnlyProvider value={{ canEdit: true, level: 'EDIT', loading: false }}>
        <DataSourceLocationsPage />
      </ReadOnlyProvider>,
    );
    const name = await screen.findByDisplayValue('共有ドライブ');
    fireEvent.change(screen.getByDisplayValue('説明'), { target: { value: '入力の途中' } });
    fireEvent.change(screen.getByDisplayValue('https://example.com/a'), {
      target: { value: 'https://example.com/b' },
    });
    api.list.mockResolvedValue([row({ name: '共有フォルダ' })]);
    fireEvent.change(name, { target: { value: '共有フォルダ' } });
    fireEvent.blur(name);
    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByDisplayValue('共有フォルダ')).toBeTruthy());
    expect(screen.getByDisplayValue('入力の途中')).toBeTruthy();
    expect(screen.getByDisplayValue('https://example.com/b')).toBeTruthy();
  });
});
