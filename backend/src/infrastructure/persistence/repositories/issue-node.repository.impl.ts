import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  IssueNode,
  IssueNodeKind,
  NodeVerification,
  NodeRecommendation,
  IIssueNodeRepository,
} from '../../../domain';
import { PrismaService } from '../prisma/prisma.service';
import { ChangeTracker } from './changed-columns';
import {
  IssueNodeKind as PrismaIssueNodeKind,
  NodeVerification as PrismaNodeVerification,
  NodeRecommendation as PrismaNodeRecommendation,
  Prisma,
} from '@prisma/client';

function toColumns(node: IssueNode) {
  return {
    treeId: node.treeId,
    parentId: node.parentId,
    depth: node.depth,
    order: node.order,
    label: node.label,
    kind: node.kind as PrismaIssueNodeKind,
    verification: node.verification as PrismaNodeVerification,
    recommendation: node.recommendation as PrismaNodeRecommendation,
    evidence: node.evidence,
    rootCauseNodeId: node.rootCauseNodeId,
    metadata: node.metadata as Prisma.InputJsonValue,
  };
}

const tracker = new ChangeTracker<IssueNode, ReturnType<typeof toColumns>>();

/**
 * ノード1件の保存処理（$transaction に渡せる形）。
 * 読み込んだノードは変更した列だけを更新し、新規ノードは作成する。
 */
export function issueNodeSaveOp(
  prisma: PrismaService,
  node: IssueNode,
): Prisma.PrismaPromise<unknown> {
  const columns = toColumns(node);
  const changed = tracker.changed(node, columns);
  tracker.loaded(node, columns);
  if (changed) {
    return prisma.issueNode.update({
      where: { id: node.id },
      data: { ...changed, updatedAt: node.updatedAt },
    });
  }
  return prisma.issueNode.upsert({
    where: { id: node.id },
    create: {
      id: node.id,
      createdAt: node.createdAt,
      updatedAt: node.updatedAt,
      ...columns,
    },
    update: { ...columns, updatedAt: node.updatedAt },
  });
}

/**
 * イシューノードリポジトリ実装
 */
@Injectable()
export class IssueNodeRepositoryImpl implements IIssueNodeRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<IssueNode | null> {
    const data = await this.prisma.issueNode.findUnique({
      where: { id },
    });

    if (!data) return null;

    return this.toDomain(data);
  }

  async findByTreeId(treeId: string): Promise<IssueNode[]> {
    const data = await this.prisma.issueNode.findMany({
      where: { treeId },
      orderBy: [{ depth: 'asc' }, { order: 'asc' }, { createdAt: 'asc' }],
    });

    return data.map((n) => this.toDomain(n));
  }

  async save(node: IssueNode): Promise<void> {
    await issueNodeSaveOp(this.prisma, node);
  }

  async saveMany(nodes: IssueNode[]): Promise<void> {
    await this.prisma.$transaction(
      nodes.map((node) => issueNodeSaveOp(this.prisma, node)),
    );
  }

  async delete(id: string): Promise<void> {
    await this.prisma.issueNode.delete({
      where: { id },
    });
  }

  generateId(): string {
    return randomUUID();
  }

  private toDomain(record: {
    id: string;
    treeId: string;
    parentId: string | null;
    depth: number;
    order: number;
    label: string;
    kind: PrismaIssueNodeKind;
    verification: PrismaNodeVerification;
    recommendation: PrismaNodeRecommendation;
    evidence: string | null;
    rootCauseNodeId: string | null;
    metadata: Prisma.JsonValue;
    createdAt: Date;
    updatedAt: Date;
  }): IssueNode {
    const node = IssueNode.reconstruct({
      id: record.id,
      treeId: record.treeId,
      parentId: record.parentId,
      depth: record.depth,
      order: record.order,
      label: record.label,
      kind: record.kind as IssueNodeKind,
      verification: record.verification as NodeVerification,
      recommendation: record.recommendation as NodeRecommendation,
      evidence: record.evidence,
      rootCauseNodeId: record.rootCauseNodeId,
      metadata: (record.metadata as Record<string, unknown>) ?? {},
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
    tracker.loaded(node, toColumns(node));
    return node;
  }
}
