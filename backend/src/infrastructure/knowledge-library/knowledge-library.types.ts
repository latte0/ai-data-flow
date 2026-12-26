import {
  KnowledgeLibraryItemType,
  RagFeatureType,
  RagScopeLevel,
} from '@prisma/client';
import type { SectionMatch } from '../../domain';

export interface KnowledgeLibrarySourceFile {
  label: string;
  url: string;
  filename: string | null;
  mimeType: string | null;
}

export interface KnowledgeLibraryResultItem {
  itemType: KnowledgeLibraryItemType;
  itemId: string;
  title: string;
  excerpt: string;
  occurredAt: Date;
  sourcePageUrl: string;
  sourceFiles: KnowledgeLibrarySourceFile[];
  folderIds: string[];
  score: number;
  /** 検索語が見つかった章（文書の全文を検索したときだけ） */
  matches?: SectionMatch[];
}

export interface KnowledgeLibrarySearchInput {
  q?: string;
  itemTypes?: KnowledgeLibraryItemType[];
  folderId?: string;
  unclassified?: boolean;
  limit?: number;
  ragFeatureType?: RagFeatureType;
  ragScopeLevel?: RagScopeLevel;
}

export interface KnowledgeLibrarySearchWarning {
  source: KnowledgeLibraryItemType | 'ACTIVITY';
  message: string;
}

export interface KnowledgeLibrarySearchResult {
  items: KnowledgeLibraryResultItem[];
  warnings: KnowledgeLibrarySearchWarning[];
  totals: Record<KnowledgeLibraryItemType | 'all', number>;
}
