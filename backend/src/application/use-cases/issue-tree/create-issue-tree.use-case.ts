import { Inject, Injectable } from '@nestjs/common';
import {
  IssueTree,
  IssueTreeType,
  IssueTreePattern,
  IssueNode,
  IssueNodeKind,
  IIssueTreeRepository,
  ISSUE_TREE_REPOSITORY,
  IIssueNodeRepository,
  ISSUE_NODE_REPOSITORY,
  IGapItemRepository,
  GAP_ITEM_REPOSITORY,
  ProjectRepository,
  PROJECT_REPOSITORY,
  OrganizationRepository,
  ORGANIZATION_REPOSITORY,
  EntityNotFoundError,
  ForbiddenError,
} from '../../../domain';

export interface CreateIssueTreeInput {
  userId: string;
  projectId: string;
  // 旧 type（互換用）。省略時は pattern から決まる
  type?: IssueTreeType;
  // 省略時は type から決まる（どちらも無ければ ISSUE_POINT）
  pattern?: IssueTreePattern;
  name: string;
  rootQuestion?: string;
  gapItemId?: string;
}

export interface CreateIssueTreeOutput {
  id: string;
  projectId: string;
  type: IssueTreeType;
  pattern: IssueTreePattern;
  name: string;
  rootQuestion: string | null;
}

/**
 * パターン → ルートノードの種別マッピング
 * - KPI → METRIC（数値ルート）
 * - それ以外 → ISSUE（汎用ルート: 課題/ゴール/対象）
 */
function rootKindForPattern(pattern: IssueTreePattern): IssueNodeKind {
  return pattern === 'KPI' ? 'METRIC' : 'ISSUE';
}

/**
 * イシューツリー作成ユースケース
 */
@Injectable()
export class CreateIssueTreeUseCase {
  constructor(
    @Inject(ISSUE_TREE_REPOSITORY)
    private readonly issueTreeRepository: IIssueTreeRepository,
    @Inject(ISSUE_NODE_REPOSITORY)
    private readonly issueNodeRepository: IIssueNodeRepository,
    @Inject(GAP_ITEM_REPOSITORY)
    private readonly gapItemRepository: IGapItemRepository,
    @Inject(PROJECT_REPOSITORY)
    private readonly projectRepository: ProjectRepository,
    @Inject(ORGANIZATION_REPOSITORY)
    private readonly organizationRepository: OrganizationRepository,
  ) {}

  async execute(input: CreateIssueTreeInput): Promise<CreateIssueTreeOutput> {
    // 1. プロジェクト存在確認
    const project = await this.projectRepository.findById(input.projectId);
    if (!project) {
      throw new EntityNotFoundError('Project', input.projectId);
    }

    // 2. 組織メンバー確認（プロジェクトスコープ認可）
    const isMember = await this.organizationRepository.isMember(
      project.organizationId,
      input.userId,
    );
    if (!isMember) {
      throw new ForbiddenError('You do not have access to this project');
    }

    // 3. ID生成
    const id = this.issueTreeRepository.generateId();

    // 4. エンティティ生成（ドメインロジック）
    //    type / pattern は片方だけでも、エンティティ側でもう片方を決める
    const tree = IssueTree.create(
      {
        projectId: input.projectId,
        type: input.type,
        pattern: input.pattern,
        name: input.name,
        rootQuestion: input.rootQuestion,
      },
      id,
    );

    // 5. リンクする GAP の確認（同一プロジェクトのみ）。
    //    ツリーを保存する前に調べ、不正なら何も残さない
    const gapItem = input.gapItemId
      ? await this.gapItemRepository.findById(input.gapItemId)
      : null;
    if (input.gapItemId && !gapItem) {
      throw new EntityNotFoundError('GapItem', input.gapItemId);
    }
    if (gapItem && gapItem.projectId !== input.projectId) {
      throw new ForbiddenError('GapItem does not belong to the specified project');
    }

    // 6. ルートノードを自動生成（現状ルート未生成が作成失敗/空表示の原因）
    //    ルート kind = パターン対応: KPI→METRIC、それ以外→ISSUE
    //    label = rootQuestion?.trim() || name
    const rootLabel = input.rootQuestion?.trim() || tree.name;
    const rootNode = IssueNode.create(
      {
        treeId: tree.id,
        parentId: null,
        depth: 0,
        order: 0,
        label: rootLabel,
        kind: rootKindForPattern(tree.pattern),
      },
      this.issueNodeRepository.generateId(),
    );

    // 7. 永続化（ツリーとルートは一緒に。GAP は確認済みなので最後に紐付ける）
    await this.issueTreeRepository.saveWithNodes(tree, [rootNode]);
    if (gapItem) {
      gapItem.linkIssueTree(tree.id);
      await this.gapItemRepository.save(gapItem);
    }

    // 8. 出力返却
    return {
      id: tree.id,
      projectId: tree.projectId,
      type: tree.type,
      pattern: tree.pattern,
      name: tree.name,
      rootQuestion: tree.rootQuestion,
    };
  }
}
