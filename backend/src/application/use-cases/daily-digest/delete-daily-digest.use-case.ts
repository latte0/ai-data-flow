import { Inject, Injectable } from '@nestjs/common';
import {
  IDailyDigestRepository,
  DAILY_DIGEST_REPOSITORY,
  ProjectRepository,
  PROJECT_REPOSITORY,
  OrganizationRepository,
  ORGANIZATION_REPOSITORY,
  EntityNotFoundError,
  ForbiddenError,
} from '../../../domain';
import {
  ProjectAccessService,
  AccessPrincipal,
} from '../../../infrastructure/services/project-access.service';

export interface DeleteDailyDigestInput {
  userId: string;
  principal: AccessPrincipal;
  dailyDigestId: string;
}

/**
 * 日次ダイジェスト削除ユースケース
 */
@Injectable()
export class DeleteDailyDigestUseCase {
  constructor(
    @Inject(DAILY_DIGEST_REPOSITORY)
    private readonly dailyDigestRepository: IDailyDigestRepository,
    @Inject(PROJECT_REPOSITORY)
    private readonly projectRepository: ProjectRepository,
    @Inject(ORGANIZATION_REPOSITORY)
    private readonly organizationRepository: OrganizationRepository,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  async execute(input: DeleteDailyDigestInput): Promise<void> {
    const digest = await this.dailyDigestRepository.findById(
      input.dailyDigestId,
    );
    if (!digest) {
      throw new EntityNotFoundError('DailyDigest', input.dailyDigestId);
    }

    const project = await this.projectRepository.findById(digest.projectId);
    if (!project) {
      throw new EntityNotFoundError('Project', digest.projectId);
    }

    const isMember = await this.organizationRepository.isMember(
      project.organizationId,
      input.userId,
    );
    if (!isMember) {
      throw new ForbiddenError('You are not a member of this organization');
    }

    // プロジェクト単位 RBAC: 書込のため edit 強制
    await this.projectAccess.assertPrincipalAccess(
      input.principal,
      digest.projectId,
      'edit',
    );

    await this.dailyDigestRepository.delete(input.dailyDigestId);
  }
}
