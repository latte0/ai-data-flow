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
import { DailyDigestOutput, toDailyDigestOutput } from './daily-digest.output';

export interface GetDailyDigestsInput {
  userId: string;
  projectId: string;
  fromDate?: Date;
  toDate?: Date;
}

/**
 * プロジェクトの日次ダイジェスト一覧取得ユースケース（日付の新しい順）
 */
@Injectable()
export class GetDailyDigestsUseCase {
  constructor(
    @Inject(DAILY_DIGEST_REPOSITORY)
    private readonly dailyDigestRepository: IDailyDigestRepository,
    @Inject(PROJECT_REPOSITORY)
    private readonly projectRepository: ProjectRepository,
    @Inject(ORGANIZATION_REPOSITORY)
    private readonly organizationRepository: OrganizationRepository,
  ) {}

  async execute(input: GetDailyDigestsInput): Promise<DailyDigestOutput[]> {
    const project = await this.projectRepository.findById(input.projectId);
    if (!project) {
      throw new EntityNotFoundError('Project', input.projectId);
    }

    const isMember = await this.organizationRepository.isMember(
      project.organizationId,
      input.userId,
    );
    if (!isMember) {
      throw new ForbiddenError('You are not a member of this organization');
    }

    const digests = await this.dailyDigestRepository.findByProjectId(
      input.projectId,
      { fromDate: input.fromDate, toDate: input.toDate },
    );

    return digests.map((d) => toDailyDigestOutput(d));
  }
}
