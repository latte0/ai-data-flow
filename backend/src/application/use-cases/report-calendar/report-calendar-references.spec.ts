import { EntityNotFoundError, ReportCalendar } from '../../../domain';
import { CreateReportCalendarUseCase } from './create-report-calendar.use-case';
import { UpdateReportCalendarUseCase } from './update-report-calendar.use-case';

function setup() {
  const save = jest.fn(async () => undefined);
  const repo = {
    generateId: () => 'new',
    findById: async () => ReportCalendar.create({ projectId: 'p1' }, 'rc1'),
    save,
  } as any;
  const projects = { findById: async () => ({ id: 'p1', organizationId: 'o1' }) } as any;
  const orgs = { isMember: async () => true } as any;
  const access = { assertPrincipalAccess: async () => undefined } as any;
  const none = { findMany: async () => [] };
  const prisma = { stakeholder: none, meeting: none } as any;
  return {
    save,
    create: new CreateReportCalendarUseCase(repo, projects, orgs, prisma),
    update: new UpdateReportCalendarUseCase(repo, projects, orgs, access, prisma),
  };
}

describe('報告カレンダーの参照先（報告先・会議体）は同じプロジェクトのものだけ', () => {
  it.each([{ stakeholderId: 'x' }, { meetingId: 'x' }])('%o を拒否し、保存しない', async (refs) => {
    const { create, update, save } = setup();
    await expect(create.execute({ userId: 'u1', projectId: 'p1', ...refs })).rejects.toThrow(
      EntityNotFoundError,
    );
    await expect(
      update.execute({ userId: 'u1', principal: { id: 'u1' } as any, id: 'rc1', ...refs }),
    ).rejects.toThrow(EntityNotFoundError);
    expect(save).not.toHaveBeenCalled();
  });

  it('解除（null）は通る', async () => {
    const { update, save } = setup();
    await update.execute({ userId: 'u1', principal: { id: 'u1' } as any, id: 'rc1', stakeholderId: null });
    expect(save).toHaveBeenCalledTimes(1);
  });
});
