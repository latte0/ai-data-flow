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
import { DailyDigestOutput, toDailyDigestOutput } from './daily-digest.output';

export interface ApproveDailyDigestInput {
  userId: string;
  principal: AccessPrincipal;
  dailyDigestId: string;
  approvedByEmail: string;
}

/**
 * 日次ダイジェストの承認ユースケース
 * 人が現在の内容を確認したことを記録する（AIエージェントからは呼ばせない想定）。
 */
@Injectable()
export class ApproveDailyDigestUseCase {
  constructor(
    @Inject(DAILY_DIGEST_REPOSITORY)
    private readonly dailyDigestRepository: IDailyDigestRepository,
    @Inject(PROJECT_REPOSITORY)
    private readonly projectRepository: ProjectRepository,
    @Inject(ORGANIZATION_REPOSITORY)
    private readonly organizationRepository: OrganizationRepository,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  async execute(input: ApproveDailyDigestInput): Promise<DailyDigestOutput> {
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

    await this.projectAccess.assertPrincipalAccess(
      input.principal,
      digest.projectId,
      'edit',
    );

    digest.approve(input.approvedByEmail);
    await this.dailyDigestRepository.update(digest);

    return toDailyDigestOutput(digest);
  }
}
