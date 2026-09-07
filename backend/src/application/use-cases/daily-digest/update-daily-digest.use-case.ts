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

export interface UpdateDailyDigestInput {
  userId: string;
  principal: AccessPrincipal;
  dailyDigestId: string;
  title?: string | null;
  content?: string;
  sources?: string | null;
  sourceLinks?: string[];
}

/**
 * 日次ダイジェスト更新ユースケース
 */
@Injectable()
export class UpdateDailyDigestUseCase {
  constructor(
    @Inject(DAILY_DIGEST_REPOSITORY)
    private readonly dailyDigestRepository: IDailyDigestRepository,
    @Inject(PROJECT_REPOSITORY)
    private readonly projectRepository: ProjectRepository,
    @Inject(ORGANIZATION_REPOSITORY)
    private readonly organizationRepository: OrganizationRepository,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  async execute(input: UpdateDailyDigestInput): Promise<DailyDigestOutput> {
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

    digest.update({
      title: input.title,
      content: input.content,
      sources: input.sources,
      sourceLinks: input.sourceLinks,
    });
    await this.dailyDigestRepository.update(digest);

    return toDailyDigestOutput(digest);
  }
}
