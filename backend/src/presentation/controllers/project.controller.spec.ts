import { ProjectByIdController } from './project.controller';
import { UpdateProjectUseCase, DeleteProjectUseCase } from '../../application';
import { EntityAlreadyExistsError, ForbiddenError, Project, ValidationError } from '../../domain';

describe('ProjectByIdController 更新・削除', () => {
  const setup = (isAdmin = true) => {
    const project = Project.reconstruct({
      id: 'p-1', organizationId: 'org-1', name: '旧名', slug: 'old-slug', description: null,
      createdAt: new Date(0), updatedAt: new Date(0),
    });
    const repo = {
      findById: jest.fn().mockResolvedValue(project),
      findByOrganizationIdAndSlug: jest.fn().mockResolvedValue(null),
      save: jest.fn().mockResolvedValue(undefined),
      delete: jest.fn().mockResolvedValue(undefined),
    } as any;
    const access = { isProjectAdmin: jest.fn().mockResolvedValue(isAdmin) } as any;
    const ctl = new ProjectByIdController(
      repo,
      {} as any,
      new UpdateProjectUseCase(repo),
      new DeleteProjectUseCase(repo, access),
    );
    return { ctl, repo, access, project };
  };
  const login = { id: 'u1', email: 'a@b.co' } as any;

  it('名前・スラッグ・説明を更新する', async () => {
    const { ctl, repo } = setup();
    await expect(
      ctl.update('p-1', { name: '新しい名前', slug: 'new-slug', description: '説明' }),
    ).resolves.toMatchObject({ id: 'p-1', name: '新しい名前', slug: 'new-slug', description: '説明' });
    expect(repo.save).toHaveBeenCalledTimes(1);
  });

  it('渡さなかった項目は変えない', async () => {
    const { ctl } = setup();
    await expect(ctl.update('p-1', { name: '新しい名前' })).resolves.toMatchObject({ slug: 'old-slug' });
  });

  it('同じ会社の別プロジェクトが使っているスラッグは拒否し、保存しない', async () => {
    const { ctl, repo } = setup();
    repo.findByOrganizationIdAndSlug.mockResolvedValue({ id: 'p-2' });
    await expect(ctl.update('p-1', { slug: 'taken' })).rejects.toBeInstanceOf(EntityAlreadyExistsError);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('使えない文字のスラッグは拒否', async () => {
    const { ctl } = setup();
    await expect(ctl.update('p-1', { slug: '日本語' })).rejects.toBeInstanceOf(ValidationError);
  });

  it('会社管理者は画面ログインで削除できる', async () => {
    const { ctl, repo } = setup();
    await ctl.remove(login, 'p-1');
    expect(repo.delete).toHaveBeenCalledWith('p-1');
  });

  it('編集権限だけの人は削除できない', async () => {
    const { ctl, repo } = setup(false);
    await expect(ctl.remove(login, 'p-1')).rejects.toBeInstanceOf(ForbiddenError);
    expect(repo.delete).not.toHaveBeenCalled();
  });

  it.each([
    { id: 'u1', email: '', apiKeyId: 'k', apiKeyRole: 'COMPANY_ADMIN', organizationId: 'org-1' },
    { id: 'u1', scopeOrgId: null },
  ])('APIキー・トークンでは管理者のものでも削除できない', async (principal) => {
    const { ctl, repo } = setup();
    await expect(ctl.remove(principal as any, 'p-1')).rejects.toBeInstanceOf(ForbiddenError);
    expect(repo.delete).not.toHaveBeenCalled();
  });
});
