import { Inject, Injectable } from '@nestjs/common';
import {
  ProjectRepository,
  PROJECT_REPOSITORY,
  EntityNotFoundError,
  ForbiddenError,
} from '../../../domain';
import { ProjectAccessService } from '../../../infrastructure/services/project-access.service';

export interface DeleteProjectInput {
  projectId: string;
  userId: string;
}

/**
 * プロジェクトを中身ごと削除するユースケース。取り消せないため、
 * 編集権ではなく会社管理者（OWNER/ADMIN）または全体管理者に限る。
 */
@Injectable()
export class DeleteProjectUseCase {
  constructor(
    @Inject(PROJECT_REPOSITORY)
    private readonly projectRepository: ProjectRepository,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  async execute(input: DeleteProjectInput): Promise<void> {
    const project = await this.projectRepository.findById(input.projectId);
    if (!project) {
      throw new EntityNotFoundError('Project', input.projectId);
    }
    if (!(await this.projectAccess.isProjectAdmin(input.projectId, input.userId))) {
      throw new ForbiddenError('プロジェクトを削除できるのは会社管理者だけです');
    }
    await this.projectRepository.delete(input.projectId);
  }
}
