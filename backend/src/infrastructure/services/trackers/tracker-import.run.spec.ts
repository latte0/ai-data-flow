/**
 * TrackerImportService.run の lastSyncedAt の進め方の検証。
 * 差分同期は lastSyncedAt 以降だけを取るので、進めすぎると課題を永久に取りこぼす。
 */
import { TrackerImportService } from './tracker-import.service';
import * as jiraApi from './jira-api';
import { NormalizedIssue } from './types';

jest.mock('./jira-api');
jest.mock('./backlog-api');

const issue = (externalKey: string): NormalizedIssue => ({
  externalKey, title: externalKey, description: null, status: 'To Do', priority: null,
  assigneeName: null, startDate: null, dueDate: null, estimatedHours: null, actualHours: null,
  parentExternalKey: null, issueType: 'Task', epicExternalKey: null, storyPoints: null,
  sprint: null, comments: undefined,
});

describe('TrackerImportService.run の lastSyncedAt', () => {
  const start = new Date('2026-12-25T00:00:00.000Z');
  const list = jiraApi.jiraListIssues as jest.MockedFunction<typeof jiraApi.jiraListIssues>;

  beforeEach(() => jest.useFakeTimers({ now: start }));
  afterEach(() => jest.useRealTimers());

  const build = (save: jest.Mock) => {
    let id = 0;
    const prisma = {
      issueTrackerConnection: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'c1', provider: 'JIRA', projectId: 'p1', host: 'https://x', email: 'a@b.c',
          projectKey: 'ABC', credentialEnc: 'enc', lastSyncedAt: null,
        }),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    const service = new TrackerImportService(
      {
        findByProjectIdAndSourceKey: jest.fn().mockResolvedValue(null),
        findById: jest.fn().mockResolvedValue(null),
        save,
        generateId: () => `t${++id}`,
      } as never,
      { findByTaskId: jest.fn().mockResolvedValue([]), save: jest.fn(), generateId: () => 'c' } as never,
      prisma as never,
      { decrypt: () => 'token' } as never,
    );
    // 一覧の取得に10分かかったことにする
    list.mockImplementation(async () => {
      jest.setSystemTime(start.getTime() + 10 * 60_000);
      return [issue('ABC-1'), issue('ABC-2')];
    });
    return { service, prisma };
  };

  it('終了時刻ではなく開始時刻まで進める（取得中に更新された課題を次回拾う）', async () => {
    const { service, prisma } = build(jest.fn().mockResolvedValue(undefined));
    await service.run('c1', 'incremental');
    expect(prisma.issueTrackerConnection.update).toHaveBeenCalledWith({
      where: { id: 'c1' },
      data: { lastSyncedAt: start, status: 'active' },
    });
  });

  it('取り込めなかった課題があるときは進めない（次回もう一度対象にする）', async () => {
    const { service, prisma } = build(
      jest.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('boom')),
    );
    const result = await service.run('c1', 'incremental');
    expect(result.skipped).toBe(1);
    expect(prisma.issueTrackerConnection.update).toHaveBeenCalledWith({
      where: { id: 'c1' },
      data: { status: 'active' },
    });
  });
});
