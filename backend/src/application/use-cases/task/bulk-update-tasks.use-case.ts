import { Inject, Injectable } from '@nestjs/common';
import {
  EntityNotFoundError,
  ForbiddenError,
  ITaskRepository,
  ORGANIZATION_REPOSITORY,
  OrganizationRepository,
  PROJECT_REPOSITORY,
  ProjectRepository,
  TASK_REPOSITORY,
  UpdateTaskProps,
  ValidationError,
} from '../../../domain';
import {
  AccessPrincipal,
  ProjectAccessService,
} from '../../../infrastructure/services/project-access.service';
import { TaskWebhookService } from '../../../infrastructure/services/task-webhook.service';
import { PrismaService } from '../../../infrastructure/persistence/prisma/prisma.service';
import { assertProjectReferences } from '../assert-project-references';
import { rollupAncestorDates } from './rollup-parent-dates';
import { assertValidEpic, isAncestorOf } from './task-graph';
import { TaskOutput, toTaskOutput } from './task.output';

/** 一括更新で変えられる項目（計画・分類まわり）。省略した項目は変更しない。 */
export type BulkTaskUpdate = { id: string } & Pick<
  UpdateTaskProps,
  | 'parentId'
  | 'status'
  | 'priority'
  | 'issueType'
  | 'epicId'
  | 'storyPoints'
  | 'sprint'
  | 'assigneeName'
  | 'assigneeRoleId'
  | 'subProjectId'
  | 'startDate'
  | 'dueDate'
  | 'progress'
  | 'milestone'
  | 'category'
  | 'order'
>;

export interface BulkUpdateTasksInput {
  userId: string;
  principal: AccessPrincipal;
  projectId: string;
  updates: BulkTaskUpdate[];
}

/**
 * タスクの一括更新（並べ替え・後続の日程ずらし・複数選択の編集）。
 * すべて検証してから 1 トランザクションで保存する＝途中まで反映された状態を作らない。
 */
@Injectable()
export class BulkUpdateTasksUseCase {
  constructor(
    @Inject(TASK_REPOSITORY)
    private readonly taskRepository: ITaskRepository,
    @Inject(PROJECT_REPOSITORY)
    private readonly projectRepository: ProjectRepository,
    @Inject(ORGANIZATION_REPOSITORY)
    private readonly organizationRepository: OrganizationRepository,
    private readonly projectAccess: ProjectAccessService,
    private readonly taskWebhook: TaskWebhookService,
    private readonly prisma: PrismaService,
  ) {}

  async execute(input: BulkUpdateTasksInput): Promise<TaskOutput[]> {
    const project = await this.projectRepository.findById(input.projectId);
    if (!project) throw new EntityNotFoundError('Project', input.projectId);
    if (!(await this.organizationRepository.isMember(project.organizationId, input.userId))) {
      throw new ForbiddenError('You are not a member of this organization');
    }
    await this.projectAccess.assertPrincipalAccess(input.principal, input.projectId, 'edit');

    const all = await this.taskRepository.findByProjectId(input.projectId);
    const byId = new Map(all.map((t) => [t.id, t]));
    const seen = new Set<string>();
    const changed = input.updates.map(({ id, ...props }) => {
      const task = byId.get(id);
      if (!task) throw new EntityNotFoundError('Task', id);
      if (seen.has(id)) throw new ValidationError(`タスク「${task.title}」が重複して指定されています`);
      seen.add(id);
      const before = { parentId: task.parentId, epicId: task.epicId, status: task.status };
      task.update(props);
      return {
        task,
        before,
        // 並び順だけの変更は「更新」として外部へ通知しない（並べ替えのたびに大量に飛ぶため）。
        notify: Object.entries(props).some(([k, v]) => k !== 'order' && v !== undefined),
        datesTouched: props.startDate !== undefined || props.dueDate !== undefined,
      };
    });

    // 関係の検証は、全件の変更を反映した後の姿に対して行う（送られた変更どうしの矛盾も拾う）。
    const parentOf = new Map(all.map((t) => [t.id, t.parentId]));
    for (const { task, before } of changed) {
      if (task.parentId !== null && task.parentId !== before.parentId) {
        const parent = byId.get(task.parentId);
        if (!parent) throw new EntityNotFoundError('Task', task.parentId);
        if (isAncestorOf(parentOf, task.id, parent.id)) {
          throw new ValidationError(`「${task.title}」を自分の配下のタスクの下へは移動できません`);
        }
      }
      if (task.epicId !== null && task.epicId !== before.epicId) {
        assertValidEpic(byId.get(task.epicId), task.epicId, task);
      }
    }

    await assertProjectReferences(
      this.prisma,
      input.projectId,
      input.updates.map(({ assigneeRoleId, subProjectId }) => ({ assigneeRoleId, subProjectId })),
    );

    await this.taskRepository.saveMany(changed.map((c) => c.task));

    // 親の期間を子に合わせる。日程か親子関係が変わったタスクの、新旧両方の親が対象。
    const parents = new Set<string>();
    for (const { task, before, datesTouched } of changed) {
      const moved = task.parentId !== before.parentId;
      if (moved && before.parentId) parents.add(before.parentId);
      if ((moved || datesTouched) && task.parentId) parents.add(task.parentId);
    }
    for (const id of parents) await rollupAncestorDates(this.taskRepository, id);

    const saved = (await this.taskRepository.findByProjectId(input.projectId)).map(toTaskOutput);
    const outputById = new Map(saved.map((t) => [t.id, t]));
    for (const { task, before, notify } of changed) {
      const output = outputById.get(task.id);
      if (!notify || !output) continue;
      await this.taskWebhook.enqueueForEvent(input.projectId, 'task.updated', output, input.userId);
      if (output.status !== before.status) {
        await this.taskWebhook.enqueueForEvent(
          input.projectId,
          'task.status_changed',
          output,
          input.userId,
        );
      }
    }
    return saved;
  }
}
