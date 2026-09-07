import { DailyDigest } from '../../../domain';

export interface DailyDigestOutput {
  id: string;
  projectId: string;
  date: Date;
  title: string | null;
  content: string;
  sources: string | null;
  sourceLinks: string[];
  createdAt: Date;
  updatedAt: Date;
}

export function toDailyDigestOutput(digest: DailyDigest): DailyDigestOutput {
  return {
    id: digest.id,
    projectId: digest.projectId,
    date: digest.date,
    title: digest.title,
    content: digest.content,
    sources: digest.sources,
    sourceLinks: digest.sourceLinks,
    createdAt: digest.createdAt,
    updatedAt: digest.updatedAt,
  };
}
