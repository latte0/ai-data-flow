import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadOnlyProvider } from '@/components/read-only-context';
import CatalogPage from './page';

const { toast } = vi.hoisted(() => ({ toast: vi.fn() }));
vi.mock('next/navigation', () => ({ useParams: () => ({ projectId: 'p1' }) }));
vi.mock('@/components/ui/use-toast', () => ({ useToast: () => ({ toast }) }));

const table = { id: 't1', name: 'orders', tags: [], informationTypeId: null, columns: [{}, {}, {}] };
const json = (body: unknown, ok = true) => ({ ok, status: ok ? 200 : 400, json: async () => body });
/** 「メソッド パス」ごとの応答。無いものは空の一覧を返す */
let replies: Record<string, ReturnType<typeof json>>;
const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
  const path = url.replace(/^https?:\/\/[^/]+/, '');
  return replies[`${init?.method ?? 'GET'} ${path}`] ?? json([]);
});

describe('データカタログ', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    replies = {
      'GET /api/tables/project/p1?include=columns': json([table]),
      'GET /api/projects/p1/data-objects': json({ objects: [], relations: [], tables: [] }),
    };
    vi.stubGlobal('fetch', fetchMock);
    render(
      <ReadOnlyProvider value={{ canEdit: true, level: 'EDIT', loading: false }}>
        <CatalogPage />
      </ReadOnlyProvider>,
    );
    await screen.findAllByText('orders');
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('カラム数を表示する', () => {
    expect(screen.getByText('3 カラム')).toBeTruthy();
  });

  it('テーブルを作成できなければ理由を知らせ、入力を残す', async () => {
    replies['POST /api/tables'] = json({ message: '同じ名前のテーブルがあります' }, false);
    fireEvent.click(screen.getByRole('button', { name: 'テーブル追加' }));
    const name = await screen.findByPlaceholderText('users');
    fireEvent.change(name, { target: { value: 'orders' } });
    fireEvent.click(screen.getByRole('button', { name: '作成' }));
    await waitFor(() => expect(toast).toHaveBeenCalled());
    expect(toast.mock.calls[0][0].description).toBe('同じ名前のテーブルがあります');
    expect((screen.getByPlaceholderText('users') as HTMLInputElement).value).toBe('orders');
  });

  it('Shift_JIS の CSV を文字化けせずに読み、失敗の理由を表示する', async () => {
    replies['POST /api/tables/import/csv'] = json({ message: '見出し行がありません' }, false);
    fireEvent.click(screen.getByRole('button', { name: /CSV/ }));
    const input = await waitFor(() => {
      const el = document.querySelector('input[type=file][accept=".csv"]');
      expect(el).toBeTruthy();
      return el as HTMLInputElement;
    });
    // 「顧客」の Shift_JIS
    const bytes = new Uint8Array([0x8c, 0xda, 0x8b, 0x71]);
    const file = new File([bytes], 'a.csv');
    file.arrayBuffer = async () => bytes.buffer;
    fireEvent.change(input, { target: { files: [file] } });
    const run = await waitFor(() => {
      const button = screen.getByRole('button', { name: /インポート$|インポート実行/ }) as HTMLButtonElement;
      expect(button.disabled).toBe(false);
      return button;
    });
    fireEvent.click(run);
    expect(await screen.findByText(/見出し行がありません/)).toBeTruthy();
    const sent = fetchMock.mock.calls.find(([url]) => url.endsWith('/import/csv'))!;
    expect(JSON.parse(sent[1]!.body as string).csv).toBe('顧客');
  });
});
