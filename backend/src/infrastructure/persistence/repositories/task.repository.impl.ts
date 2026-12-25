import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import {
  Task,
  TaskStatus,
  TaskPriority,
  TaskIssueType,
} from '../../../domain/entities/task.entity';
import { IssueNodeKind } from '../../../domain/entities/issue-node.entity';
import {
  ITaskRepository,
  TaskDependencyRecord,
  TaskDependencyType,
} from '../../../domain/repositories/task.repository';
import { PrismaService } from '../prisma/prisma.service';

/** read 時に issueNode リレーションを join するための include 条件 */
const ISSUE_NODE_INCLUDE = {
  issueNode: { select: { id: true, label: true, kind: true } },
} as const;

@Injectable()
export class TaskRepositoryImpl implements ITaskRepository {
  constructor(private readonly prisma: PrismaService) {}

  private toDomain(record: {
    id: string;
    projectId: string;
    parentId: string | null;
    sourceKey: string | null;
    title: string;
    description: string | null;
    status: string;
    priority: string;
    issueType: string;
    epicId: string | null;
    storyPoints: number | null;
    sprint: string | null;
    assigneeName: string | null;
    assigneeRoleId: string | null;
    issueNodeId: string | null;
    riskId: string | null;
    gapItemId: string | null;
    startDate: Date | null;
    dueDate: Date | null;
    progress: number;
    estimatedHours: number | null;
    actualHours: number | null;
    milestone: string | null;
    category: string | null;
    order: number;
    acceptanceCriteria: string | null;
    subProjectId: string | null;
    baselineStartDate: Date | null;
    baselineDueDate: Date | null;
    createdAt: Date;
    updatedAt: Date;
    issueNode?: { id: string; label: string; kind: string } | null;
  }): Task {
    return Task.reconstruct({
      id: record.id,
      projectId: record.projectId,
      parentId: record.parentId,
      sourceKey: record.sourceKey,
      title: record.title,
      description: record.description,
      status: record.status as TaskStatus,
      priority: record.priority as TaskPriority,
      issueType: record.issueType as TaskIssueType,
      epicId: record.epicId,
      storyPoints: record.storyPoints,
      sprint: record.sprint,
      assigneeName: record.assigneeName,
      assigneeRoleId: record.assigneeRoleId,
      issueNodeId: record.issueNodeId,
      linkedIssueNode: record.issueNode
        ? {
            id: record.issueNode.id,
            label: record.issueNode.label,
            kind: record.issueNode.kind as IssueNodeKind,
          }
        : null,
      riskId: record.riskId,
      gapItemId: record.gapItemId,
      startDate: record.startDate,
      dueDate: record.dueDate,
      progress: record.progress,
      estimatedHours: record.estimatedHours,
      actualHours: record.actualHours,
      milestone: record.milestone,
      category: record.category,
      order: record.order,
      acceptanceCriteria: record.acceptanceCriteria,
      subProjectId: record.subProjectId,
      baselineStartDate: record.baselineStartDate,
      baselineDueDate: record.baselineDueDate,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  async findById(id: string): Promise<Task | null> {
    const record = await this.prisma.task.findUnique({
      where: { id },
      include: ISSUE_NODE_INCLUDE,
    });
    if (!record) return null;
    return this.toDomain(record);
  }

  async findByProjectId(
    projectId: string,
    issueNodeId?: string,
  ): Promise<Task[]> {
    const records = await this.prisma.task.findMany({
      where: {
        projectId,
        ...(issueNodeId ? { issueNodeId } : {}),
      },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      include: ISSUE_NODE_INCLUDE,
    });
    return records.map((r) => this.toDomain(r));
  }

  async findChildrenByParentId(parentId: string): Promise<Task[]> {
    const records = await this.prisma.task.findMany({
      where: { parentId },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      include: ISSUE_NODE_INCLUDE,
    });
    return records.map((r) => this.toDomain(r));
  }

  async findByProjectIdAndSourceKey(
    projectId: string,
    sourceKey: string,
  ): Promise<Task | null> {
    const record = await this.prisma.task.findUnique({
      where: { projectId_sourceKey: { projectId, sourceKey } },
      include: ISSUE_NODE_INCLUDE,
    });
    if (!record) return null;
    return this.toDomain(record);
  }

  async save(task: Task): Promise<void> {
    await this.upsert(task);
  }

  async saveMany(tasks: Task[]): Promise<void> {
    await this.prisma.$transaction(tasks.map((t) => this.upsert(t)));
  }

  async setBaseline(
    projectId: string,
    taskIds: string[] | null,
    clear: boolean,
  ): Promise<number> {
    const scope = taskIds ? Prisma.sql`AND id = ANY(${taskIds})` : Prisma.empty;
    const values = clear
      ? Prisma.sql`baseline_start_date = NULL, baseline_due_date = NULL`
      : Prisma.sql`baseline_start_date = start_date, baseline_due_date = due_date`;
    return this.prisma.$executeRaw`
      UPDATE tasks SET ${values} WHERE project_id = ${projectId} ${scope}`;
  }

  private upsert(task: Task) {
    const data = {
      projectId: task.projectId,
      parentId: task.parentId,
      sourceKey: task.sourceKey,
      title: task.title,
      description: task.description,
      status: task.status as TaskStatus,
      priority: task.priority as TaskPriority,
      issueType: task.issueType as TaskIssueType,
      epicId: task.epicId,
      storyPoints: task.storyPoints,
      sprint: task.sprint,
      assigneeName: task.assigneeName,
      assigneeRoleId: task.assigneeRoleId,
      issueNodeId: task.issueNodeId,
      riskId: task.riskId,
      gapItemId: task.gapItemId,
      startDate: task.startDate,
      dueDate: task.dueDate,
      progress: task.progress,
      estimatedHours: task.estimatedHours,
      actualHours: task.actualHours,
      milestone: task.milestone,
      category: task.category,
      order: task.order,
      acceptanceCriteria: task.acceptanceCriteria,
      subProjectId: task.subProjectId,
    };

    return this.prisma.task.upsert({
      where: { id: task.id },
      create: {
        id: task.id,
        ...data,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt,
      },
      update: {
        ...data,
        updatedAt: task.updatedAt,
      },
    });
  }

  async delete(id: string): Promise<void> {
    // 子タスクはスキーマの onDelete: Cascade で連鎖削除される。
    // 依存関係（TaskDependency）も onDelete: Cascade で削除される。
    await this.prisma.task.delete({ where: { id } });
  }

  generateId(): string {
    return randomUUID();
  }

  // ===== 依存関係 =====

  private toDepRecord(record: {
    id: string;
    predecessorId: string;
    successorId: string;
    type: TaskDependencyType;
    lagDays: number;
  }): TaskDependencyRecord {
    return {
      id: record.id,
      predecessorId: record.predecessorId,
      successorId: record.successorId,
      type: record.type,
      lagDays: record.lagDays,
    };
  }

  async findDependenciesByProjectId(
    projectId: string,
  ): Promise<TaskDependencyRecord[]> {
    const records = await this.prisma.taskDependency.findMany({
      where: { successor: { projectId } },
      orderBy: { createdAt: 'asc' },
    });
    return records.map((r) => this.toDepRecord(r));
  }

  async findDependenciesByTaskId(
    taskId: string,
  ): Promise<TaskDependencyRecord[]> {
    const records = await this.prisma.taskDependency.findMany({
      where: {
        OR: [{ predecessorId: taskId }, { successorId: taskId }],
      },
      orderBy: { createdAt: 'asc' },
    });
    return records.map((r) => this.toDepRecord(r));
  }

  async findDependencyById(
    depId: string,
  ): Promise<TaskDependencyRecord | null> {
    const record = await this.prisma.taskDependency.findUnique({
      where: { id: depId },
    });
    if (!record) return null;
    return this.toDepRecord(record);
  }

  async addDependency(
    predecessorId: string,
    successorId: string,
    options: { type?: TaskDependencyType; lagDays?: number } = {},
  ): Promise<TaskDependencyRecord> {
    const record = await this.prisma.taskDependency.upsert({
      where: {
        predecessorId_successorId: { predecessorId, successorId },
      },
      create: { id: randomUUID(), predecessorId, successorId, ...options },
      update: options,
    });
    return this.toDepRecord(record);
  }

  async deleteDependency(depId: string): Promise<void> {
    await this.prisma.taskDependency.delete({ where: { id: depId } });
  }

  async deleteDependencyByPair(
    predecessorId: string,
    successorId: string,
  ): Promise<void> {
    await this.prisma.taskDependency.delete({
      where: {
        predecessorId_successorId: { predecessorId, successorId },
      },
    });
  }
}
