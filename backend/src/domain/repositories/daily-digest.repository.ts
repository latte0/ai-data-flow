import { DailyDigest } from '../entities/daily-digest.entity';

export const DAILY_DIGEST_REPOSITORY = Symbol('IDailyDigestRepository');

export interface IDailyDigestRepository {
  findById(id: string): Promise<DailyDigest | null>;
  findByProjectId(
    projectId: string,
    filter?: { fromDate?: Date; toDate?: Date },
  ): Promise<DailyDigest[]>;
  findByProjectIdAndDate(
    projectId: string,
    date: Date,
  ): Promise<DailyDigest | null>;
  create(digest: DailyDigest): Promise<void>;
  update(digest: DailyDigest): Promise<void>;
  delete(id: string): Promise<void>;
  generateId(): string;
}
