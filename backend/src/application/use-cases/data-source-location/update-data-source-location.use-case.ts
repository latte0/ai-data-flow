import { Inject, Injectable } from '@nestjs/common';
import {
  IDataSourceLocationRepository,
  DATA_SOURCE_LOCATION_REPOSITORY,
  ProjectRepository,
  PROJECT_REPOSITORY,
  OrganizationRepository,
  ORGANIZATION_REPOSITORY,
  EntityNotFoundError,
  ForbiddenError,
} from '../../../domain';
import { PrismaService } from '../../../infrastructure/persistence/prisma/prisma.service';
import { assertProjectReferences } from '../assert-project-references';
import {
  ProjectAccessService,
  AccessPrincipal,
} from '../../../infrastructure/services/project-access.service';
import {
  DataSourceLocationOutput,
  toDataSourceLocationOutput,
} from './data-source-location.output';

export interface UpdateDataSourceLocationInput {
  userId: string;
  principal: AccessPrincipal;
  dataSourceLocationId: string;
  name?: string;
  category?: string | null;
  path?: string | null;
  description?: string | null;
  visibility?: string | null;
  freshnessNote?: string | null;
  sourceLinks?: string[];
  order?: number;
  subProjectId?: string | null;
}

/**
 * 一次データ所在の更新ユースケース
 */
@Injectable()
export class UpdateDataSourceLocationUseCase {
  constructor(
    @Inject(DATA_SOURCE_LOCATION_REPOSITORY)
    private readonly dataSourceLocationRepository: IDataSourceLocationRepository,
    @Inject(PROJECT_REPOSITORY)
    private readonly projectRepository: ProjectRepository,
    @Inject(ORGANIZATION_REPOSITORY)
    private readonly organizationRepository: OrganizationRepository,
    private readonly projectAccess: ProjectAccessService,
    private readonly prisma: PrismaService,
  ) {}

  async execute(
    input: UpdateDataSourceLocationInput,
  ): Promise<DataSourceLocationOutput> {
    const location = await this.dataSourceLocationRepository.findById(
      input.dataSourceLocationId,
    );
    if (!location) {
      throw new EntityNotFoundError(
        'DataSourceLocation',
        input.dataSourceLocationId,
      );
    }

    const project = await this.projectRepository.findById(location.projectId);
    if (!project) {
      throw new EntityNotFoundError('Project', location.projectId);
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
      location.projectId,
      'edit',
    );

    await assertProjectReferences(this.prisma, location.projectId, [
      { subProjectId: input.subProjectId },
    ]);

    location.update({
      name: input.name,
      category: input.category,
      path: input.path,
      description: input.description,
      visibility: input.visibility,
      freshnessNote: input.freshnessNote,
      sourceLinks: input.sourceLinks,
      order: input.order,
      subProjectId: input.subProjectId,
    });
    await this.dataSourceLocationRepository.update(location);

    return toDataSourceLocationOutput(location);
  }
}
