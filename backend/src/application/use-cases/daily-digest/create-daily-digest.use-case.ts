import { Inject, Injectable } from '@nestjs/common';
import {
  DailyDigest,
  IDailyDigestRepository,
  DAILY_DIGEST_REPOSITORY,
  ProjectRepository,
  PROJECT_REPOSITORY,
  OrganizationRepository,
  ORGANIZATION_REPOSITORY,
  EntityNotFoundError,
  EntityAlreadyExistsError,
  ForbiddenError,
} from '../../../domain';
import { DailyDigestOutput, toDailyDigestOutput } from './daily-digest.output';

export interface CreateDailyDigestInput {
  userId: string;
  projectId: string;
  date: Date;
  title?: string | null;
  content: string;
  sources?: string | null;
  sourceLinks?: string[];
}

/**
 * 日次ダイジェスト作成ユースケース
 * projectId + date は一意（同じ日付で2件目を作ろうとした場合は更新を促す）。
 */
@Injectable()
export class CreateDailyDigestUseCase {
  constructor(
    @Inject(DAILY_DIGEST_REPOSITORY)
    private readonly dailyDigestRepository: IDailyDigestRepository,
    @Inject(PROJECT_REPOSITORY)
    private readonly projectRepository: ProjectRepository,
    @Inject(ORGANIZATION_REPOSITORY)
    private readonly organizationRepository: OrganizationRepository,
  ) {}

  async execute(input: CreateDailyDigestInput): Promise<DailyDigestOutput> {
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

    const existing = await this.dailyDigestRepository.findByProjectIdAndDate(
      input.projectId,
      input.date,
    );
    if (existing) {
      throw new EntityAlreadyExistsError(
        'DailyDigest',
        'date',
        `${input.date.toISOString().slice(0, 10)}（daily_digest_update で既存分を更新してください）`,
      );
    }

    const id = this.dailyDigestRepository.generateId();
    const digest = DailyDigest.create(
      {
        projectId: input.projectId,
        date: input.date,
        title: input.title,
        content: input.content,
        sources: input.sources,
        sourceLinks: input.sourceLinks,
      },
      id,
    );

    await this.dailyDigestRepository.create(digest);

    return toDailyDigestOutput(digest);
  }
}
