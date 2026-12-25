import { Inject, Injectable } from '@nestjs/common';
import {
  Role,
  RoleType,
  RoleRepository,
  ROLE_REPOSITORY,
  ProjectRepository,
  PROJECT_REPOSITORY,
  EntityNotFoundError,
} from '../../../domain';
import { RoleNameTakenError } from './role-name-taken.error';

export interface CreateRoleInput {
  projectId: string;
  name: string;
  type: RoleType;
  description?: string;
  color?: string;
  responsibility?: string | null;
  decisionScope?: string | null;
  kpi?: string | null;
  // 所属システム / サブ領域（共通マスタ基盤。任意）
  systemId?: string | null;
  subProjectId?: string | null;
}

export interface CreateRoleOutput {
  id: string;
  projectId: string;
  name: string;
  type: RoleType;
  description: string | null;
  color: string | null;
  responsibility: string | null;
  decisionScope: string | null;
  kpi: string | null;
  // 所属システム / サブ領域（共通マスタ基盤。任意）
  systemId: string | null;
  subProjectId: string | null;
}

/**
 * ロール作成ユースケース
 */
@Injectable()
export class CreateRoleUseCase {
  constructor(
    @Inject(ROLE_REPOSITORY)
    private readonly roleRepository: RoleRepository,
    @Inject(PROJECT_REPOSITORY)
    private readonly projectRepository: ProjectRepository,
  ) {}

  async execute(input: CreateRoleInput): Promise<CreateRoleOutput> {
    // 1. プロジェクト存在確認
    const project = await this.projectRepository.findById(input.projectId);
    if (!project) {
      throw new EntityNotFoundError('Project', input.projectId);
    }

    // 2. 名前重複チェック（プロジェクト内）
    const siblings = await this.roleRepository.findByProjectId(input.projectId);
    const name = input.name?.trim();
    if (siblings.some((r) => r.name === name)) {
      throw new RoleNameTakenError(name);
    }

    // 3. ID生成
    const id = this.roleRepository.generateId();

    // 4. ロールエンティティ生成（ドメインロジック）
    const role = Role.create(
      {
        projectId: input.projectId,
        name: input.name,
        type: input.type,
        description: input.description,
        color: input.color,
        responsibility: input.responsibility,
        decisionScope: input.decisionScope,
        kpi: input.kpi,
        systemId: input.systemId,
        subProjectId: input.subProjectId,
      },
      id,
    );
    // 既存のレーンの間に割り込まないよう、並び順の最後に付ける
    role.changeOrder(Math.max(-1, ...siblings.map((r) => r.order)) + 1);

    // 5. 永続化
    await this.roleRepository.save(role);

    // 6. 出力返却
    return {
      id: role.id,
      projectId: role.projectId,
      name: role.name,
      type: role.type,
      description: role.description,
      color: role.color,
      responsibility: role.responsibility,
      decisionScope: role.decisionScope,
      kpi: role.kpi,
      systemId: role.systemId,
      subProjectId: role.subProjectId,
    };
  }
}

