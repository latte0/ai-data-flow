import { Inject, Injectable } from '@nestjs/common';
import {
  ITaskCommentRepository,
  TASK_COMMENT_REPOSITORY,
  ITaskRepository,
  TASK_REPOSITORY,
  EntityNotFoundError,
  ForbiddenError,
} from '../../../domain';
import { TaskCommentOutput, toTaskCommentOutput } from './task-comment.output';
import {
  ProjectAccessService,
  AccessPrincipal,
} from '../../../infrastructure/services/project-access.service';

export interface UpdateTaskCommentInput {
  userId: string;
  principal: AccessPrincipal;
  commentId: string;
  body: string;
}

/**
 * タスクコメント更新ユースケース。
 * 編集できるのは作者本人だけ（ほかの人が書き換えると、作者の発言として残ってしまうため）。
 */
@Injectable()
export class UpdateTaskCommentUseCase {
  constructor(
    @Inject(TASK_COMMENT_REPOSITORY)
    private readonly taskCommentRepository: ITaskCommentRepository,
    @Inject(TASK_REPOSITORY)
    private readonly taskRepository: ITaskRepository,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  async execute(input: UpdateTaskCommentInput): Promise<TaskCommentOutput> {
    const comment = await this.taskCommentRepository.findById(input.commentId);
    if (!comment) {
      throw new EntityNotFoundError('TaskComment', input.commentId);
    }

    const task = await this.taskRepository.findById(comment.taskId);
    if (!task) {
      throw new EntityNotFoundError('Task', comment.taskId);
    }

    // プロジェクト単位 RBAC: コメント編集は書込のため edit 強制（VIEW のみのユーザーは
    // 自分のコメントでも編集不可）。
    await this.projectAccess.assertPrincipalAccess(
      input.principal,
      task.projectId,
      'edit',
    );

    if (!comment.isAuthor(input.userId)) {
      throw new ForbiddenError('コメントを編集できるのは、投稿した本人だけです');
    }

    comment.editBody(input.body);

    await this.taskCommentRepository.save(comment);

    return toTaskCommentOutput(comment);
  }
}
