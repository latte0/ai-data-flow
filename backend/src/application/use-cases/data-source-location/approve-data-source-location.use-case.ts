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
  ProjectAccessService,
  AccessPrincipal,
} from '../../../infrastructure/services/project-access.service';
import {
  DataSourceLocationOutput,
  toDataSourceLocationOutput,
} from './data-source-location.output';

export interface ApproveDataSourceLocationInput {
  userId: string;
  principal: AccessPrincipal;
  dataSourceLocationId: string;
  approvedByEmail: string;
}

/**
 * 一次データ所在の承認ユースケース
 * 人が現在の内容を確認したことを記録する（AIエージェントからは呼ばせない想定）。
 */
@Injectable()
export class ApproveDataSourceLocationUseCase {
  constructor(
    @Inject(DATA_SOURCE_LOCATION_REPOSITORY)
    private readonly dataSourceLocationRepository: IDataSourceLocationRepository,
    @Inject(PROJECT_REPOSITORY)
    private readonly projectRepository: ProjectRepository,
    @Inject(ORGANIZATION_REPOSITORY)
    private readonly organizationRepository: OrganizationRepository,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  async execute(
    input: ApproveDataSourceLocationInput,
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

    await this.projectAccess.assertPrincipalAccess(
      input.principal,
      location.projectId,
      'edit',
    );

    location.approve(input.approvedByEmail);
    await this.dataSourceLocationRepository.update(location);

    return toDataSourceLocationOutput(location);
  }
}
