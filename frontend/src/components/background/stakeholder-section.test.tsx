import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Stakeholder } from '@/lib/stakeholders';
import { StakeholderSection } from './stakeholder-section';

const person = (n: number, over: Partial<Stakeholder> = {}) =>
  ({ id: `s${n}`, projectId: 'p1', name: `人${n}`, order: n, side: 'INTERNAL', ...over }) as Stakeholder;

function setup(people: Stakeholder[], over = {}) {
  const props = {
    projectId: 'p1',
    stakeholders: people,
    roleNames: ['PM', '承認者'],
    sponsorId: null,
    approverId: null,
    loadError: null,
    onSelect: vi.fn(),
    onChange: vi.fn(),
    onCreate: vi.fn().mockResolvedValue(undefined),
    ...over,
  };
  render(<StakeholderSection {...props} />);
  return props;
}

describe('StakeholderSection', () => {
  it('スポンサーと承認者を、一覧の人から選べる・外せる', async () => {
    const p = setup([person(1), person(2)], { approverId: 's2' });
    await userEvent.selectOptions(screen.getByLabelText('スポンサー'), 's1');
    expect(p.onSelect).toHaveBeenCalledWith('sponsorStakeholderId', 's1');
    await userEvent.selectOptions(screen.getByLabelText('承認者'), '');
    expect(p.onSelect).toHaveBeenCalledWith('approverStakeholderId', null);
  });

  it('その場で直した項目だけを保存する', async () => {
    const p = setup([person(1, { role: 'PM' })]);
    const role = screen.getByRole('combobox', { name: '人1の役割' });
    await userEvent.clear(role);
    await userEvent.tab();
    expect(p.onChange).toHaveBeenCalledWith('s1', { role: null });
    await userEvent.selectOptions(screen.getByLabelText('人1の影響度'), '高');
    expect(p.onChange).toHaveBeenCalledWith('s1', { influence: '高' }, { revertOnError: true });
  });

  it('決めた区分でない昔の値は、選び直すまで消さずに見せる', () => {
    setup([person(1, { influence: 'とても高い', support: '支持' })]);
    expect(screen.getByLabelText('人1の影響度')).toHaveDisplayValue('とても高い');
    expect(screen.getByLabelText('人1の支持度')).toHaveDisplayValue('支持');
  });

  it('氏名を入れて追加できる。失敗したら入力を残して知らせる', async () => {
    const p = setup([]);
    await userEvent.click(screen.getByRole('button', { name: '人を追加' }));
    const submit = screen.getByRole('button', { name: '追加する' });
    expect(submit).toBeDisabled();
    await userEvent.type(screen.getByLabelText('氏名'), '佐藤');
    p.onCreate.mockRejectedValueOnce(new Error('ステークホルダーの作成に失敗しました'));
    await userEvent.click(submit);
    expect(await screen.findByText('ステークホルダーの作成に失敗しました')).toBeInTheDocument();
    expect(screen.getByLabelText('氏名')).toHaveValue('佐藤');
    await userEvent.click(submit);
    await waitFor(() => expect(screen.queryByLabelText('氏名')).toBeNull());
    expect(p.onCreate).toHaveBeenLastCalledWith(expect.objectContaining({ name: '佐藤' }));
  });

  it('人数が多いときは10人まで出し、残りは押したら出す', async () => {
    setup(Array.from({ length: 13 }, (_, i) => person(i + 1)));
    expect(screen.queryByLabelText('人11の氏名')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: '残り 3 人を表示' }));
    expect(screen.getByLabelText('人13の氏名')).toBeInTheDocument();
  });

  it('詳しい項目は、前からあるステークホルダー管理の画面へ案内する', () => {
    setup([]);
    expect(screen.getByRole('link', { name: /ステークホルダー管理/ })).toHaveAttribute(
      'href',
      '/dashboard/projects/p1/stakeholder-management',
    );
  });
});
