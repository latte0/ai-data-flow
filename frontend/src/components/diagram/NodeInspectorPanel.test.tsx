import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NodeInspectorPanel } from './NodeInspectorPanel';

const { api, toast, upload } = vi.hoisted(() => ({
  api: { list: vi.fn(), create: vi.fn(), remove: vi.fn(), fileUrl: () => '#' },
  toast: vi.fn(),
  upload: vi.fn(),
}));
vi.mock('@/components/ui/use-toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/lib/node-attachments', () => ({ nodeAttachmentApi: api }));
vi.mock('@/lib/upload', () => ({ uploadProjectFile: upload }));
vi.mock('./AttachmentViewer', () => ({ AttachmentViewer: () => null }));

const item = { id: 'x1', caption: null, attachment: { id: 'a1', filename: '図.png', displayName: null } };

describe('NodeInspectorPanel', () => {
  let container: HTMLElement;
  beforeEach(async () => {
    vi.clearAllMocks();
    api.list.mockResolvedValue([item]);
    ({ container } = render(
      <NodeInspectorPanel projectId="p1" nodeKind="DFD_NODE" nodeId="n1" nodeLabel="受注" onClose={() => {}} />,
    ));
    await screen.findByText('図.png');
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('確認してから添付を外し、失敗したら理由を知らせる', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const remove = screen.getByText('図.png').parentElement!.querySelector('button')!;
    fireEvent.click(remove);
    expect(api.remove).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    api.remove.mockRejectedValue(new Error('権限がありません'));
    fireEvent.click(remove);
    await waitFor(() => expect(toast).toHaveBeenCalled());
    expect(toast.mock.calls[0][0].description).toBe('権限がありません');
  });

  it('途中で失敗したら理由を知らせ、添付できた分を表示する', async () => {
    upload.mockResolvedValueOnce({ id: 'a2' }).mockRejectedValueOnce(new Error('容量が大きすぎます'));
    api.create.mockResolvedValue({});
    const files = [new File(['1'], '1.png', { type: 'image/png' }), new File(['2'], '2.png', { type: 'image/png' })];
    fireEvent.change(container.querySelector('input[type=file]')!, { target: { files } });
    await waitFor(() => expect(toast).toHaveBeenCalled());
    expect(toast.mock.calls[0][0].description).toBe('容量が大きすぎます');
    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));
  });
});
