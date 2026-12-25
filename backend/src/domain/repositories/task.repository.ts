import { Task } from '../entities/task.entity';

export const TASK_REPOSITORY = Symbol('TASK_REPOSITORY');

/**
 * 依存タイプ（Prisma enum TaskDependencyType と一致）。
 * FS=終了→開始（既定） / SS=開始→開始 / FF=終了→終了 / SF=開始→終了
 */
export const TASK_DEPENDENCY_TYPES = ['FS', 'SS', 'FF', 'SF'] as const;
export type TaskDependencyType = (typeof TASK_DEPENDENCY_TYPES)[number];

/** タスク依存関係（先行 -> 後続）。 */
export interface TaskDependencyRecord {
  id: string;
  predecessorId: string;
  successorId: string;
  type: TaskDependencyType;
  /** ラグ（日）。負値はリード（前倒し）。 */
  lagDays: number;
}

export interface ITaskRepository {
  findById(id: string): Promise<Task | null>;
  /**
   * プロジェクトのタスクをフラットに返す（order -> createdAt 昇順）。
   * issueNodeId を渡すと、その紐付けノードのタスクのみに絞り込む。
   */
  findByProjectId(projectId: string, issueNodeId?: string): Promise<Task[]>;
  /** 直下の子タスク（親付け替えや削除前チェック用） */
  findChildrenByParentId(parentId: string): Promise<Task[]>;
  /**
   * 外部トラッカー由来キー（sourceKey）で 1 件取得（プロジェクト内一意）。
   * 移行/同期の冪等 upsert に使う（既存があれば更新、無ければ新規作成）。
   */
  findByProjectIdAndSourceKey(
    projectId: string,
    sourceKey: string,
  ): Promise<Task | null>;
  save(task: Task): Promise<void>;
  /** 複数タスクを 1 トランザクションで保存する。 */
  saveMany(tasks: Task[]): Promise<void>;
  /**
   * 現在の日程をベースラインへ写す（clear なら消す）。taskIds が null ならプロジェクト全体。
   * 更新件数を返す。
   */
  setBaseline(projectId: string, taskIds: string[] | null, clear: boolean): Promise<number>;
  /** 子タスクはスキーマの onDelete: Cascade で連鎖削除される */
  delete(id: string): Promise<void>;
  generateId(): string;

  // ===== 依存関係 =====
  /** プロジェクト内タスクに紐づく依存関係を一覧取得 */
  findDependenciesByProjectId(
    projectId: string,
  ): Promise<TaskDependencyRecord[]>;
  /** あるタスクが関係する依存関係を取得（先行・後続どちらでも） */
  findDependenciesByTaskId(taskId: string): Promise<TaskDependencyRecord[]>;
  findDependencyById(depId: string): Promise<TaskDependencyRecord | null>;
  /** 依存を追加（既存ペアがあれば、指定された type / lagDays だけ更新して返す） */
  addDependency(
    predecessorId: string,
    successorId: string,
    options?: { type?: TaskDependencyType; lagDays?: number },
  ): Promise<TaskDependencyRecord>;
  deleteDependency(depId: string): Promise<void>;
  deleteDependencyByPair(
    predecessorId: string,
    successorId: string,
  ): Promise<void>;
}
