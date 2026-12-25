import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InformationTypeRegistry } from './InformationTypeRegistry';

const { api } = vi.hoisted(() => ({
  api: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    listAttachments: vi.fn(),
    deleteAttachment: vi.fn(),
    fileUrl: () => '#',
  },
}));
vi.mock('@/lib/dfd', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/dfd')>()),
  informationTypeApi: api,
}));

const type = (id: string, name: string) => ({ id, name, category: 'DOCUMENT', attachmentCount: 1 });

describe('InformationTypeRegistry', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    api.list.mockResolvedValue([type('i1', '受注書'), type('i2', '請求書')]);
    api.listAttachments.mockResolvedValue([{ id: 'a1', filename: '見本.pdf' }]);
    render(<InformationTypeRegistry projectId="p1" />);
    await screen.findByText('受注書');
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('保存できなければ理由を出し、編集中のまま残す', async () => {
    api.update.mockRejectedValue(new Error('同じ名前があります'));
    fireEvent.click(screen.getAllByTitle('名称・分類を編集')[0]);
    const input = screen.getByDisplayValue('受注書');
    fireEvent.change(input, { target: { value: '請求書' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(await screen.findByText('同じ名前があります')).toBeTruthy();
    expect(screen.getByDisplayValue('請求書')).toBe(input);
  });

  it('ほかの行を削除しても、編集中の行は閉じない', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    api.delete.mockResolvedValue(undefined);
    fireEvent.click(screen.getAllByTitle('名称・分類を編集')[0]);
    const input = screen.getByDisplayValue('受注書');
    fireEvent.change(input, { target: { value: '入力の途中' } });
    api.list.mockResolvedValue([type('i1', '受注書')]);
    fireEvent.click(screen.getByTitle('削除')); // 編集中の行には削除ボタンが無い
    await waitFor(() => expect(screen.queryByText('請求書')).toBeNull());
    expect(screen.getByDisplayValue('入力の途中')).toBe(input);
  });

  it('具体帳票は確認してから削除する', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    api.deleteAttachment.mockResolvedValue(undefined);
    fireEvent.click(screen.getAllByTitle('具体帳票を表示')[0]);
    const remove = await screen.findByTitle('この具体帳票を削除');
    fireEvent.click(remove);
    expect(api.deleteAttachment).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    fireEvent.click(remove);
    await waitFor(() => expect(api.deleteAttachment).toHaveBeenCalledWith('a1'));
  });
});
