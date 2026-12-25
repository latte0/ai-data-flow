import { Role } from '../../../domain';
import { EntityAlreadyExistsError } from '../../../domain/errors';
import { CreateRoleUseCase } from './create-role.use-case';
import { UpdateRoleUseCase } from './update-role.use-case';

const role = (id: string, name: string, order: number) =>
  Role.reconstruct({
    id,
    projectId: 'p1',
    name,
    type: 'HUMAN',
    description: null,
    color: null,
    order,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

function repoWith(rows: Role[]) {
  return {
    findById: jest.fn(async (id: string) => rows.find((r) => r.id === id) ?? null),
    findByProjectId: jest.fn(async () => rows),
    findByProjectIdAndName: jest.fn(
      async (_p: string, name: string) => rows.find((r) => r.name === name) ?? null,
    ),
    existsByProjectIdAndName: jest.fn(async (_p: string, name: string) =>
      rows.some((r) => r.name === name),
    ),
    save: jest.fn(async (_role: Role) => undefined),
    generateId: () => 'new',
  } as any;
}
const projects = { findById: async () => ({ id: 'p1' }) } as any;

describe('CreateRoleUseCase', () => {
  it('新しいロールは並び順のいちばん後ろに付く（先頭へ割り込まない）', async () => {
    const repo = repoWith([role('a', '受付', 0), role('b', '倉庫', 4)]);
    await new CreateRoleUseCase(repo, projects).execute({ projectId: 'p1', name: '経理', type: 'HUMAN' });
    expect(repo.save.mock.calls[0][0].order).toBe(5);
  });

  it('最初のロールは 0 から始める', async () => {
    const repo = repoWith([]);
    await new CreateRoleUseCase(repo, projects).execute({ projectId: 'p1', name: '経理', type: 'HUMAN' });
    expect(repo.save.mock.calls[0][0].order).toBe(0);
  });

  it('前後の空白だけが違う同名も、日本語の重複エラーにする', async () => {
    const run = new CreateRoleUseCase(repoWith([role('a', '受付', 0)]), projects).execute({
      projectId: 'p1',
      name: ' 受付 ',
      type: 'HUMAN',
    });
    await expect(run).rejects.toBeInstanceOf(EntityAlreadyExistsError);
    await expect(run).rejects.toThrow('ロール「受付」はすでにあります');
  });
});

describe('UpdateRoleUseCase', () => {
  it('既にある名前へは変えられず、日本語の重複エラー（409）にする', async () => {
    const repo = repoWith([role('a', '受付', 0), role('b', '倉庫', 1)]);
    const run = new UpdateRoleUseCase(repo).execute({ id: 'b', name: '受付' });
    await expect(run).rejects.toBeInstanceOf(EntityAlreadyExistsError);
    await expect(run).rejects.toThrow('ロール「受付」はすでにあります');
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('名前を変えない保存（自分と同じ名前）は通す', async () => {
    const repo = repoWith([role('a', '受付', 0)]);
    await new UpdateRoleUseCase(repo).execute({ id: 'a', name: '受付', kpi: '即日回答' });
    expect(repo.save).toHaveBeenCalledTimes(1);
  });
});
