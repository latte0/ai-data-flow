import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DataSourceLocation } from '../../../domain/entities/data-source-location.entity';
import { IDataSourceLocationRepository } from '../../../domain/repositories/data-source-location.repository';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DataSourceLocationRepositoryImpl
  implements IDataSourceLocationRepository
{
  constructor(private readonly prisma: PrismaService) {}

  private toDomain(record: {
    id: string;
    projectId: string;
    name: string;
    category: string | null;
    path: string | null;
    description: string | null;
    visibility: string | null;
    freshnessNote: string | null;
    sourceLinks: string[];
    order: number;
    subProjectId: string | null;
    approvedAt: Date | null;
    approvedByEmail: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): DataSourceLocation {
    return DataSourceLocation.reconstruct({
      id: record.id,
      projectId: record.projectId,
      name: record.name,
      category: record.category,
      path: record.path,
      description: record.description,
      visibility: record.visibility,
      freshnessNote: record.freshnessNote,
      sourceLinks: record.sourceLinks,
      order: record.order,
      subProjectId: record.subProjectId,
      approvedAt: record.approvedAt,
      approvedByEmail: record.approvedByEmail,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  async findById(id: string): Promise<DataSourceLocation | null> {
    const record = await this.prisma.dataSourceLocation.findUnique({
      where: { id },
    });
    if (!record) return null;
    return this.toDomain(record);
  }

  async findByProjectId(projectId: string): Promise<DataSourceLocation[]> {
    const records = await this.prisma.dataSourceLocation.findMany({
      where: { projectId },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    });
    return records.map((r) => this.toDomain(r));
  }

  async create(location: DataSourceLocation): Promise<void> {
    await this.prisma.dataSourceLocation.create({
      data: {
        id: location.id,
        projectId: location.projectId,
        subProjectId: location.subProjectId,
        name: location.name,
        category: location.category,
        path: location.path,
        description: location.description,
        visibility: location.visibility,
        freshnessNote: location.freshnessNote,
        sourceLinks: location.sourceLinks,
        order: location.order,
        createdAt: location.createdAt,
        updatedAt: location.updatedAt,
      },
    });
  }

  async update(location: DataSourceLocation): Promise<void> {
    await this.prisma.dataSourceLocation.update({
      where: { id: location.id },
      data: {
        subProjectId: location.subProjectId,
        name: location.name,
        category: location.category,
        path: location.path,
        description: location.description,
        visibility: location.visibility,
        freshnessNote: location.freshnessNote,
        sourceLinks: location.sourceLinks,
        order: location.order,
        approvedAt: location.approvedAt,
        approvedByEmail: location.approvedByEmail,
        updatedAt: location.updatedAt,
      },
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.dataSourceLocation.delete({ where: { id } });
  }

  generateId(): string {
    return randomUUID();
  }
}
