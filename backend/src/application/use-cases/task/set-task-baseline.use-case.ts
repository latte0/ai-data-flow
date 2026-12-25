import { Inject, Injectable } from '@nestjs/common';
import {
  EntityNotFoundError,
  ForbiddenError,
  ITaskRepository,
  ORGANIZATION_REPOSITORY,
  OrganizationRepository,
  PROJECT_REPOSITORY,
  ProjectRepository,
  TASK_REPOSITORY,
} from '../../../domain';
import {
  AccessPrincipal,
  ProjectAccessService,
} from '../../../infrastructure/services/project-access.service';

export interface SetTaskBaselineInput {
  userId: string;
  principal: AccessPrincipal;
  projectId: string;
  /** 対象を絞る場合のタスクID。省略でプロジェクト全体。 */
  taskIds?: string[];
  /** true ならベースラインを消す。 */
  clear?: boolean;
}

/** 現在の日程をベースライン（承認時点の計画）として記録する。以後の遅れはここを基準に測る。 */
@Injectable()
export class SetTaskBaselineUseCase {
  constructor(
    @Inject(TASK_REPOSITORY)
    private readonly taskRepository: ITaskRepository,
    @Inject(PROJECT_REPOSITORY)
    private readonly projectRepository: ProjectRepository,
    @Inject(ORGANIZATION_REPOSITORY)
    private readonly organizationRepository: OrganizationRepository,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  async execute(input: SetTaskBaselineInput): Promise<{ updated: number }> {
    const project = await this.projectRepository.findById(input.projectId);
    if (!project) throw new EntityNotFoundError('Project', input.projectId);
    if (!(await this.organizationRepository.isMember(project.organizationId, input.userId))) {
      throw new ForbiddenError('You are not a member of this organization');
    }
    await this.projectAccess.assertPrincipalAccess(input.principal, input.projectId, 'edit');
    return {
      updated: await this.taskRepository.setBaseline(
        input.projectId,
        input.taskIds ?? null,
        input.clear ?? false,
      ),
    };
  }
}
