import { Injectable } from '@nestjs/common';
import { EntityNotFoundError } from '../../../domain';
import { PrismaService } from '../../../infrastructure/persistence/prisma/prisma.service';
import {
  AccessPrincipal,
  ProjectAccessService,
} from '../../../infrastructure/services/project-access.service';
import {
  DOCUMENT_DETAIL_SELECT,
  KnowledgeDocumentContentOutput,
  KnowledgeDocumentListItem,
  toDocumentContent,
  toDocumentDetail,
} from './knowledge-document-detail';

/** ナレッジ文書 1 件を、全文つきで読む。 */
@Injectable()
export class GetKnowledgeDocumentUseCase {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  async execute(input: {
    principal: AccessPrincipal;
    id: string;
  }): Promise<KnowledgeDocumentContentOutput> {
    const row = await this.prisma.knowledgeDocument.findUnique({
      where: { id: input.id },
      select: { ...DOCUMENT_DETAIL_SELECT, contentText: true },
    });
    if (!row) throw new EntityNotFoundError('KnowledgeDocument', input.id);
    await this.projectAccess.assertPrincipalAccess(input.principal, row.projectId, 'view');
    return toDocumentContent(row);
  }
}

/** 案件のナレッジ文書の一覧。本文は重いので、有無だけを返す。 */
@Injectable()
export class ListKnowledgeDocumentsUseCase {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectAccess: ProjectAccessService,
  ) {}

  async execute(input: {
    principal: AccessPrincipal;
    projectId: string;
  }): Promise<KnowledgeDocumentListItem[]> {
    const { projectId } = input;
    await this.projectAccess.assertPrincipalAccess(input.principal, projectId, 'view');
    const [rows, empty] = await Promise.all([
      this.prisma.knowledgeDocument.findMany({
        where: { projectId },
        select: DOCUMENT_DETAIL_SELECT,
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.knowledgeDocument.findMany({
        where: { projectId, OR: [{ contentText: null }, { contentText: '' }] },
        select: { id: true },
      }),
    ]);
    const emptyIds = new Set(empty.map((r) => r.id));
    return rows.map((row) => ({ ...toDocumentDetail(row), hasContent: !emptyIds.has(row.id) }));
  }
}
