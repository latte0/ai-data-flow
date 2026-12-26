import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReadOnlyProvider } from '@/components/read-only-context';
import MeetingOccurrencesPage from './page';

vi.mock('next/navigation', () => ({ useParams: () => ({ projectId: 'p1' }) }));
vi.mock('@/components/google/GoogleShareGuide', () => ({ GoogleShareGuide: () => null }));
vi.mock('@/lib/stakeholders', () => ({ listMeetings: async () => [] }));
vi.mock('@/lib/meeting-occurrences', () => ({
  listMeetingOccurrences: async () => [
    { id: 'm1', title: '第3回 定例会', heldAt: '2026-04-10T01:00:00.000Z', decisions: '・締め時間は16時', nextActions: '・見本を送る' },
  ],
}));
vi.mock('@/components/decisions/meeting-lines-dialog', () => ({
  MeetingLinesDialog: ({ mode, text, meeting }: { mode: string; text: string; meeting: { id: string } }) => <p>{`${meeting.id}/${mode}/${text}`}</p>,
}));

const openMeeting = async (canEdit: boolean) => {
  render(
    <ReadOnlyProvider value={{ canEdit, level: canEdit ? 'EDIT' : 'VIEW', loading: false }}>
      <MeetingOccurrencesPage />
    </ReadOnlyProvider>,
  );
  fireEvent.click(await screen.findByText('第3回 定例会'));
};
afterEach(cleanup);

describe('実会議から決定の記録・タスクを作る', () => {
  it('決定事項とネクストアクションの文を、その会議の行として渡す', async () => {
    await openMeeting(true);
    fireEvent.click(screen.getByRole('button', { name: '決定の記録にする' }));
    expect(screen.getByText('m1/decision/・締め時間は16時')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'タスクにする' }));
    expect(screen.getByText('m1/task/・見本を送る')).toBeTruthy();
  });

  it('閲覧だけの人には、作るボタンを出さない', async () => {
    await openMeeting(false);
    expect(screen.getByDisplayValue('・締め時間は16時')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /決定の記録にする|タスクにする/ })).toBeNull();
  });
});
