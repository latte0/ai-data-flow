import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Constraint } from '../../../domain/entities/constraint.entity';
import { IConstraintRepository } from '../../../domain/repositories/constraint.repository';
import { PrismaService } from '../prisma/prisma.service';
import { ChangeTracker } from './changed-columns';

function toColumns(constraint: Constraint) {
  return {
    subProjectId: constraint.subProjectId,
    title: constraint.title,
    description: constraint.description,
    category: constraint.category,
    kind: constraint.kind,
    order: constraint.order,
  };
}

const tracker = new ChangeTracker<Constraint, ReturnType<typeof toColumns>>();

@Injectable()
export class ConstraintRepositoryImpl implements IConstraintRepository {
  constructor(private readonly prisma: PrismaService) {}

  private toDomain(record: {
    id: string;
    projectId: string;
    title: string;
    description: string | null;
    category: string | null;
    kind: string | null;
    order: number;
    subProjectId: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): Constraint {
    const constraint = Constraint.reconstruct({
      id: record.id,
      projectId: record.projectId,
      title: record.title,
      description: record.description,
      category: record.category,
      kind: record.kind,
      order: record.order,
      subProjectId: record.subProjectId,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
    tracker.loaded(constraint, toColumns(constraint));
    return constraint;
  }

  async findById(id: string): Promise<Constraint | null> {
    const record = await this.prisma.constraint.findUnique({ where: { id } });
    if (!record) return null;
    return this.toDomain(record);
  }

  async findByProjectId(projectId: string): Promise<Constraint[]> {
    const records = await this.prisma.constraint.findMany({
      where: { projectId },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    });
    return records.map((r) => this.toDomain(r));
  }

  async create(constraint: Constraint): Promise<void> {
    await this.prisma.constraint.create({
      data: {
        id: constraint.id,
        projectId: constraint.projectId,
        subProjectId: constraint.subProjectId,
        title: constraint.title,
        description: constraint.description,
        category: constraint.category,
        kind: constraint.kind,
        order: constraint.order,
        createdAt: constraint.createdAt,
        updatedAt: constraint.updatedAt,
      },
    });
  }

  async update(constraint: Constraint): Promise<void> {
    const columns = toColumns(constraint);
    await this.prisma.constraint.update({
      where: { id: constraint.id },
      data: {
        ...(tracker.changed(constraint, columns) ?? columns),
        updatedAt: constraint.updatedAt,
      },
    });
    tracker.loaded(constraint, columns);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.constraint.delete({ where: { id } });
  }

  generateId(): string {
    return randomUUID();
  }
}
