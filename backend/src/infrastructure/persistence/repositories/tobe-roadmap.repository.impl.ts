import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { TobeRoadmap, ITobeRoadmapRepository } from '../../../domain';
import { PrismaService } from '../prisma/prisma.service';
import { ChangeTracker } from './changed-columns';

function toColumns(tobeRoadmap: TobeRoadmap) {
  return {
    subProjectId: tobeRoadmap.subProjectId,
    tobeVisionId: tobeRoadmap.tobeVisionId,
    phase: tobeRoadmap.phase,
    measure: tobeRoadmap.measure,
    roi: tobeRoadmap.roi,
    cost: tobeRoadmap.cost,
    payback: tobeRoadmap.payback,
    scope: tobeRoadmap.scope,
    order: tobeRoadmap.order,
  };
}

const tracker = new ChangeTracker<TobeRoadmap, ReturnType<typeof toColumns>>();

/**
 * TobeRoadmap リポジトリ実装
 */
@Injectable()
export class TobeRoadmapRepositoryImpl implements ITobeRoadmapRepository {
  constructor(private readonly prisma: PrismaService) {}

  private toDomain(data: {
    id: string;
    projectId: string;
    subProjectId: string | null;
    tobeVisionId: string | null;
    phase: string | null;
    measure: string | null;
    roi: string | null;
    cost: string | null;
    payback: string | null;
    scope: string | null;
    order: number;
    createdAt: Date;
    updatedAt: Date;
  }): TobeRoadmap {
    const tobeRoadmap = TobeRoadmap.reconstruct({
      id: data.id,
      projectId: data.projectId,
      subProjectId: data.subProjectId,
      tobeVisionId: data.tobeVisionId,
      phase: data.phase,
      measure: data.measure,
      roi: data.roi,
      cost: data.cost,
      payback: data.payback,
      scope: data.scope,
      order: data.order,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
    });
    tracker.loaded(tobeRoadmap, toColumns(tobeRoadmap));
    return tobeRoadmap;
  }

  async findById(id: string): Promise<TobeRoadmap | null> {
    const data = await this.prisma.tobeRoadmap.findUnique({ where: { id } });
    if (!data) return null;
    return this.toDomain(data);
  }

  async findByProjectId(projectId: string): Promise<TobeRoadmap[]> {
    const data = await this.prisma.tobeRoadmap.findMany({
      where: { projectId },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    });
    return data.map((r) => this.toDomain(r));
  }

  async save(tobeRoadmap: TobeRoadmap): Promise<void> {
    const columns = toColumns(tobeRoadmap);
    const changed = tracker.changed(tobeRoadmap, columns);
    if (changed) {
      await this.prisma.tobeRoadmap.update({
        where: { id: tobeRoadmap.id },
        data: { ...changed, updatedAt: tobeRoadmap.updatedAt },
      });
    } else {
      await this.prisma.tobeRoadmap.create({
        data: {
          id: tobeRoadmap.id,
          projectId: tobeRoadmap.projectId,
          createdAt: tobeRoadmap.createdAt,
          updatedAt: tobeRoadmap.updatedAt,
          ...columns,
        },
      });
    }
    tracker.loaded(tobeRoadmap, columns);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.tobeRoadmap.delete({ where: { id } });
  }

  generateId(): string {
    return randomUUID();
  }
}
