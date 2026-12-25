import { IssueNode } from '../entities';

/**
 * イシューノードリポジトリインターフェース
 */
export interface IIssueNodeRepository {
  /**
   * IDで検索
   */
  findById(id: string): Promise<IssueNode | null>;

  /**
   * ツリー内のノード一覧（depth, order, 作成日時 でソート）
   */
  findByTreeId(treeId: string): Promise<IssueNode[]>;

  /**
   * 保存
   */
  save(node: IssueNode): Promise<void>;

  /**
   * 複数ノードをまとめて保存（すべて成功するか、何も保存しないか）
   */
  saveMany(nodes: IssueNode[]): Promise<void>;

  /**
   * 削除
   */
  delete(id: string): Promise<void>;

  /**
   * IDの生成
   */
  generateId(): string;
}

export const ISSUE_NODE_REPOSITORY = Symbol('ISSUE_NODE_REPOSITORY');
