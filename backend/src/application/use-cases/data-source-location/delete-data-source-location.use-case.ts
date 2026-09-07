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

export interface DeleteDataSourceLocationInput {
  userId: string;
  principal: AccessPrincipal;
  dataSourceLocationId: string;
}

/**
 * 一次データ所在の削除ユースケース
 */
@Injectable()
export class DeleteDataSourceLocationUseCase {
  constructor(
    @Inject(DATA_SOURCE_LOCATION_REPOSITORY)
    private readonly dataSourceLocationRepository: IDataSourceLocationRepository,
    @Inject(PROJECT_REPOSITORY)
    private readonly projectRepository: ProjectRepository,
    @Inject(ORGANIZATION_REPOSITORY)
    private readonly organizationRepository: OrganizationRepository,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  async execute(input: DeleteDataSourceLocationInput): Promise<void> {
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

    await this.dataSourceLocationRepository.delete(
      input.dataSourceLocationId,
    );
  }
}
