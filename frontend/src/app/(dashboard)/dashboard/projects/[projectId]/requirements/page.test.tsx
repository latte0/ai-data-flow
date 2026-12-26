import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadOnlyProvider } from '@/components/read-only-context';
import RequirementsPage from './page';

vi.mock('next/navigation', () => ({ useParams: () => ({ projectId: 'p1' }) }));
vi.mock('@/components/ui/manual-dialog', () => ({ ManualButton: () => null }));
vi.mock('@/components/io/FeatureSectionIo', () => ({ FeatureSectionIo: () => null }));
vi.mock('@/components/prompts/ai-model-select', () => ({ AiModelSelect: () => null }));

const base = { type: 'FUNCTIONAL', priority: 'MEDIUM', status: 'DRAFT', order: 0 };
let puts: Array<{ url: string; body: unknown }>;
let posts: unknown[];
let failPut: boolean;
let listCalls: number;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  puts = [];
  posts = [];
  failPut = false;
  listCalls = 0;
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') {
        puts.push({ url, body: JSON.parse(String(init.body)) });
        return failPut ? json({}, 500) : json({});
      }
      if (init?.method === 'POST') {
        posts.push(JSON.parse(String(init.body)));
        return json({}, 201);
      }
      if (url.includes('/requirements/project/')) {
        listCalls++;
        return json([
          {
            ...base, id: 'r1', code: 'REQ-001', title: '注文を登録する', description: '紙の注文書から', depth: 0,
            children: [{ ...base, id: 'r2', code: 'REQ-002', title: '納期を確かめる', depth: 1 }],
          },
        ]);
      }
      return json([]);
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

async function open(canEdit = true) {
  render(
    <ReadOnlyProvider value={{ canEdit, level: canEdit ? 'EDIT' : 'VIEW', loading: false }}>
      <RequirementsPage />
    </ReadOnlyProvider>,
  );
  await screen.findByText('注文を登録する');
}

async function choose(dialog: HTMLElement, label: string, option: string) {
  fireEvent.keyDown(within(dialog).getByRole('combobox', { name: label }), { key: 'Enter' });
  fireEvent.keyDown(await screen.findByRole('option', { name: option }), { key: 'Enter' });
}

describe('要求定義: 書き直し', () => {
  it('いまの内容が入った欄を直すと、変えた項目だけを保存し、一覧はその場で変わる', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(screen.getByRole('button', { name: 'REQ-001 を編集' }));

    const dialog = await screen.findByRole('dialog', { name: '要求を編集' });
    expect(within(dialog).getByLabelText('説明')).toHaveValue('紙の注文書から');
    const title = within(dialog).getByLabelText('タイトル');
    await user.clear(title);
    await user.type(title, '注文を取り込む');
    await choose(dialog, '状態', '承認済');
    await user.click(within(dialog).getByRole('button', { name: '保存' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(puts).toEqual([
      { url: expect.stringMatching(/\/api\/requirements\/r1$/), body: { title: '注文を取り込む', status: 'APPROVED' } },
    ]);
    expect(screen.getByText('注文を取り込む')).toBeInTheDocument();
    expect(screen.getByText('承認済')).toBeInTheDocument();
    expect(listCalls).toBe(1);
  });

  it('子の要求も直せて、開いた枝は閉じない', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(screen.getByRole('button', { name: 'REQ-001 の子要求を開く' }));
    await user.click(screen.getByRole('button', { name: 'REQ-002 を編集' }));
    const dialog = await screen.findByRole('dialog', { name: '要求を編集' });
    await user.type(within(dialog).getByLabelText('説明'), '在庫も見る');
    await user.click(within(dialog).getByRole('button', { name: '保存' }));

    expect(await screen.findByText('在庫も見る')).toBeInTheDocument();
    expect(puts[0].body).toEqual({ description: '在庫も見る' });
  });

  it('説明は空にできる', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(screen.getByRole('button', { name: 'REQ-001 を編集' }));
    const dialog = await screen.findByRole('dialog', { name: '要求を編集' });
    await user.clear(within(dialog).getByLabelText('説明'));
    await user.click(within(dialog).getByRole('button', { name: '保存' }));
    await waitFor(() => expect(puts[0]?.body).toEqual({ description: '' }));
    await waitFor(() => expect(screen.queryByText('紙の注文書から')).toBeNull());
  });

  it('保存に失敗したら、書いた文を残して知らせる', async () => {
    failPut = true;
    const user = userEvent.setup();
    await open();
    await user.click(screen.getByRole('button', { name: 'REQ-001 を編集' }));
    const dialog = await screen.findByRole('dialog', { name: '要求を編集' });
    await user.type(within(dialog).getByLabelText('タイトル'), '(改)');
    await user.click(within(dialog).getByRole('button', { name: '保存' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('保存できませんでした');
    expect(within(dialog).getByLabelText('タイトル')).toHaveValue('注文を登録する(改)');
  });

  it('何も変えずに保存を押したときは、送らずに閉じる', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(screen.getByRole('button', { name: 'REQ-001 を編集' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: '保存' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(puts).toEqual([]);
  });

  it('編集を閉じたあとの「要求を追加」は、空の欄から始まり、新しい要求になる', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(screen.getByRole('button', { name: 'REQ-001 を編集' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'キャンセル' }));
    await user.click(screen.getByRole('button', { name: '要求を追加' }));
    const dialog = await screen.findByRole('dialog', { name: '要求を追加' });
    expect(within(dialog).getByLabelText('タイトル')).toHaveValue('');
    await user.type(within(dialog).getByLabelText('タイトル'), '新しい要求');
    await user.click(within(dialog).getByRole('button', { name: '追加' }));
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ projectId: 'p1', title: '新しい要求' });
    expect(puts).toEqual([]);
  });

  it('閲覧だけの人には、編集のボタンを出さない', async () => {
    await open(false);
    expect(screen.queryByRole('button', { name: /を編集/ })).toBeNull();
  });
});
