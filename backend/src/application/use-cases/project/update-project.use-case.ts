import { Inject, Injectable } from '@nestjs/common';
import {
  Project,
  ProjectRepository,
  PROJECT_REPOSITORY,
  EntityAlreadyExistsError,
  EntityNotFoundError,
} from '../../../domain';

export interface UpdateProjectInput {
  projectId: string;
  /** undefined=変更しない */
  name?: string;
  slug?: string;
  description?: string | null;
}

/**
 * プロジェクトの基本情報（名前・スラッグ・説明）を更新するユースケース。
 * 権限（プロジェクトの編集権）は ProjectAccessGuard が確認する。
 */
@Injectable()
export class UpdateProjectUseCase {
  constructor(
    @Inject(PROJECT_REPOSITORY)
    private readonly projectRepository: ProjectRepository,
  ) {}

  async execute(input: UpdateProjectInput): Promise<Project> {
    const project = await this.projectRepository.findById(input.projectId);
    if (!project) {
      throw new EntityNotFoundError('Project', input.projectId);
    }

    if (input.name !== undefined) project.changeName(input.name);
    if (input.description !== undefined) project.changeDescription(input.description);
    if (input.slug !== undefined && input.slug !== project.slug) {
      project.changeSlug(input.slug);
      // スラッグは会社の中で一意
      const holder = await this.projectRepository.findByOrganizationIdAndSlug(
        project.organizationId,
        project.slug,
      );
      if (holder && holder.id !== project.id) {
        throw new EntityAlreadyExistsError('Project', 'slug', project.slug);
      }
    }

    await this.projectRepository.save(project);
    return project;
  }
}
