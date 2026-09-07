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
import {
  DataSourceLocationOutput,
  toDataSourceLocationOutput,
} from './data-source-location.output';

export interface GetDataSourceLocationsInput {
  userId: string;
  projectId: string;
}

/**
 * プロジェクトの一次データ所在一覧取得ユースケース
 */
@Injectable()
export class GetDataSourceLocationsUseCase {
  constructor(
    @Inject(DATA_SOURCE_LOCATION_REPOSITORY)
    private readonly dataSourceLocationRepository: IDataSourceLocationRepository,
    @Inject(PROJECT_REPOSITORY)
    private readonly projectRepository: ProjectRepository,
    @Inject(ORGANIZATION_REPOSITORY)
    private readonly organizationRepository: OrganizationRepository,
  ) {}

  async execute(
    input: GetDataSourceLocationsInput,
  ): Promise<DataSourceLocationOutput[]> {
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

    const locations = await this.dataSourceLocationRepository.findByProjectId(
      input.projectId,
    );

    return locations.map((l) => toDataSourceLocationOutput(l));
  }
}
