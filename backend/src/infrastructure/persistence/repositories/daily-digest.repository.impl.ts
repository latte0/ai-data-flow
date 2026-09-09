import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { DailyDigest } from '../../../domain/entities/daily-digest.entity';
import { IDailyDigestRepository } from '../../../domain/repositories/daily-digest.repository';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DailyDigestRepositoryImpl implements IDailyDigestRepository {
  constructor(private readonly prisma: PrismaService) {}

  private toDomain(record: {
    id: string;
    projectId: string;
    date: Date;
    title: string | null;
    content: string;
    sources: string | null;
    sourceLinks: string[];
    approvedAt: Date | null;
    approvedByEmail: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): DailyDigest {
    return DailyDigest.reconstruct({
      id: record.id,
      projectId: record.projectId,
      date: record.date,
      title: record.title,
      content: record.content,
      sources: record.sources,
      sourceLinks: record.sourceLinks,
      approvedAt: record.approvedAt,
      approvedByEmail: record.approvedByEmail,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  async findById(id: string): Promise<DailyDigest | null> {
    const record = await this.prisma.dailyDigest.findUnique({
      where: { id },
    });
    if (!record) return null;
    return this.toDomain(record);
  }

  async findByProjectId(
    projectId: string,
    filter?: { fromDate?: Date; toDate?: Date },
  ): Promise<DailyDigest[]> {
    const records = await this.prisma.dailyDigest.findMany({
      where: {
        projectId,
        ...(filter?.fromDate || filter?.toDate
          ? {
              date: {
                ...(filter.fromDate ? { gte: filter.fromDate } : {}),
                ...(filter.toDate ? { lte: filter.toDate } : {}),
              },
            }
          : {}),
      },
      orderBy: [{ date: 'desc' }],
    });
    return records.map((r) => this.toDomain(r));
  }

  async findByProjectIdAndDate(
    projectId: string,
    date: Date,
  ): Promise<DailyDigest | null> {
    const record = await this.prisma.dailyDigest.findUnique({
      where: { projectId_date: { projectId, date } },
    });
    if (!record) return null;
    return this.toDomain(record);
  }

  async create(digest: DailyDigest): Promise<void> {
    await this.prisma.dailyDigest.create({
      data: {
        id: digest.id,
        projectId: digest.projectId,
        date: digest.date,
        title: digest.title,
        content: digest.content,
        sources: digest.sources,
        sourceLinks: digest.sourceLinks,
        createdAt: digest.createdAt,
        updatedAt: digest.updatedAt,
      },
    });
  }

  async update(digest: DailyDigest): Promise<void> {
    await this.prisma.dailyDigest.update({
      where: { id: digest.id },
      data: {
        title: digest.title,
        content: digest.content,
        sources: digest.sources,
        sourceLinks: digest.sourceLinks,
        approvedAt: digest.approvedAt,
        approvedByEmail: digest.approvedByEmail,
        updatedAt: digest.updatedAt,
      },
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.dailyDigest.delete({ where: { id } });
  }

  generateId(): string {
    return randomUUID();
  }
}
