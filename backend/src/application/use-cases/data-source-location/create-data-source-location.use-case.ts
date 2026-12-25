import { Inject, Injectable } from '@nestjs/common';
import {
  DataSourceLocation,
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
  DataSourceLocationOutput,
  toDataSourceLocationOutput,
} from './data-source-location.output';

export interface CreateDataSourceLocationInput {
  userId: string;
  projectId: string;
  name: string;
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
 * 一次データ所在の登録ユースケース
 */
@Injectable()
export class CreateDataSourceLocationUseCase {
  constructor(
    @Inject(DATA_SOURCE_LOCATION_REPOSITORY)
    private readonly dataSourceLocationRepository: IDataSourceLocationRepository,
    @Inject(PROJECT_REPOSITORY)
    private readonly projectRepository: ProjectRepository,
    @Inject(ORGANIZATION_REPOSITORY)
    private readonly organizationRepository: OrganizationRepository,
    private readonly prisma: PrismaService,
  ) {}

  async execute(
    input: CreateDataSourceLocationInput,
  ): Promise<DataSourceLocationOutput> {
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

    await assertProjectReferences(this.prisma, input.projectId, [
      { subProjectId: input.subProjectId },
    ]);

    const id = this.dataSourceLocationRepository.generateId();
    const location = DataSourceLocation.create(
      {
        projectId: input.projectId,
        name: input.name,
        category: input.category,
        path: input.path,
        description: input.description,
        visibility: input.visibility,
        freshnessNote: input.freshnessNote,
        sourceLinks: input.sourceLinks,
        order: input.order,
        subProjectId: input.subProjectId,
      },
      id,
    );

    await this.dataSourceLocationRepository.create(location);

    return toDataSourceLocationOutput(location);
  }
}
