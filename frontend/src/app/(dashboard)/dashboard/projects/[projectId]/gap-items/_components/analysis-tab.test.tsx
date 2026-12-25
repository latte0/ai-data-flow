import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadOnlyProvider } from '@/components/read-only-context';
import { AnalysisTab } from './analysis-tab';

vi.mock('../_lib/use-analysis-sheet', () => ({
  useAnalysisSheet: () => ({
    rows: [],
    setRows: () => {},
    loading: false,
    saving: false,
    savedAt: null,
    error: null,
    save: async () => {},
  }),
}));

const renderAs = (canEdit: boolean) =>
  render(
    <ReadOnlyProvider value={{ canEdit, level: canEdit ? 'EDIT' : 'VIEW', loading: false }}>
      <AnalysisTab projectId="p1" />
    </ReadOnlyProvider>,
  );
const isDisabled = (el: HTMLElement) => el.matches(':disabled');

describe('AnalysisTab（閲覧専用）', () => {
  beforeEach(() => vi.clearAllMocks());

  it('ツールの切替はでき、保存だけが無効になる', () => {
    renderAs(false);
    const leak = screen.getByRole('button', { name: /漏れ/ });
    expect(isDisabled(leak)).toBe(false);
    fireEvent.click(leak);
    expect(isDisabled(screen.getByRole('button', { name: '保存' }))).toBe(true);
  });

  it('編集できる人は保存できる', () => {
    renderAs(true);
    expect(isDisabled(screen.getByRole('button', { name: '保存' }))).toBe(false);
  });
});
