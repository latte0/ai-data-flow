import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReadOnlyProvider } from '@/components/read-only-context';
import { EditableRows } from './editable-rows';

const COLUMNS = [
  { key: 'goal', label: '目標', example: '例：ミスを減らす' },
  { key: 'due', label: '期限', example: '例：3月末' },
];
const setup = (rows: { id: string; [k: string]: string }[] = []) => {
  const onChange = vi.fn();
  const onDelete = vi.fn();
  const ui = (r = rows) => (
    <EditableRows title="測れる目標" addLabel="目標を追加" columns={COLUMNS} rows={r} onChange={onChange} onDelete={onDelete} />
  );
  return { ...render(ui()), ui, onChange, onDelete };
};
afterEach(() => vi.restoreAllMocks());

describe('EditableRows', () => {
  it('行を足しただけでは保存せず、書いた列だけを保存する', async () => {
    const { onChange } = setup();
    await userEvent.click(screen.getByRole('button', { name: '目標を追加' }));
    expect(onChange).not.toHaveBeenCalled();
    const first = screen.getByRole('textbox', { name: '1行目の目標' });
    expect(first).toHaveFocus();
    await userEvent.type(first, 'ミスを減らす');
    await userEvent.tab();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(expect.any(String), { goal: 'ミスを減らす' });
  });

  it('足した行が保存されて戻ってきても、行は増えず順番も変わらない', async () => {
    const { rerender, ui, onChange } = setup();
    const add = screen.getByRole('button', { name: '目標を追加' });
    await userEvent.click(add);
    await userEvent.click(add);
    await userEvent.type(screen.getByRole('textbox', { name: '2行目の目標' }), 'B');
    await userEvent.tab();
    const id = onChange.mock.calls[0][0];
    rerender(ui([{ id, goal: 'B', due: '' }]));
    expect(screen.getAllByRole('textbox', { name: /の目標$/ }).map((e) => (e as HTMLTextAreaElement).value)).toEqual(['', 'B']);
  });

  it('書いてある行は確かめてから消し、空の行はそのまま消す', async () => {
    const { onDelete } = setup([{ id: 'a', goal: 'A', due: '' }]);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await userEvent.click(screen.getByRole('button', { name: '1行目を削除' }));
    expect(onDelete).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    await userEvent.click(screen.getByRole('button', { name: '1行目を削除' }));
    expect(onDelete).toHaveBeenCalledWith('a');

    confirm.mockClear();
    await userEvent.click(screen.getByRole('button', { name: '目標を追加' }));
    await userEvent.click(screen.getByRole('button', { name: '2行目を削除' }));
    expect(confirm).not.toHaveBeenCalled();
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('閲覧だけの権限では、追加と削除を出さない', () => {
    const saved = [{ id: 'a', goal: 'A', due: '' }];
    const table = (
      <ReadOnlyProvider value={{ canEdit: false, level: 'VIEW', loading: false }}>
        <EditableRows title="測れる目標" addLabel="目標を追加" columns={COLUMNS} rows={saved} onChange={vi.fn()} onDelete={vi.fn()} />
      </ReadOnlyProvider>
    );
    const { container } = render(table);
    expect(within(container).queryByRole('button')).toBeNull();
  });
});
