import { Injectable } from '@nestjs/common';
import { InquiryKind, InquiryPriority, InquiryStatus, Prisma } from '@prisma/client';
import { EntityNotFoundError, parseJstDay, toJstDay } from '../../domain';
import { PrismaService } from '../persistence/prisma/prisma.service';
import {
  assertInProject,
  dayString,
  emptyToNull,
  normalizeCodes,
  requireTitle,
  sourceInput,
} from './record-fields';

/** まだ終わっていない状態。期限を過ぎていれば「期限切れ」になる。 */
export const OPEN_INQUIRY_STATUSES: InquiryStatus[] = ['DRAFT', 'WAITING', 'IN_PROGRESS', 'PARTIAL'];

export interface InquiryQuery {
  kind?: InquiryKind[];
  status?: InquiryStatus[];
  priority?: InquiryPriority[];
  department?: string;
  person?: string;
  overdue?: boolean;
  q?: string;
}

export interface InquiryInput {
  kind?: InquiryKind;
  title?: string;
  body?: string | null;
  reason?: string | null;
  assumption?: string | null;
  category?: string | null;
  department?: string | null;
  person?: string | null;
  stakeholderId?: string | null;
  priority?: InquiryPriority;
  dueDate?: string | null;
  status?: InquiryStatus;
  answer?: string | null;
  answeredAt?: string | null;
  response?: string | null;
  declineReason?: string | null;
  meetingOccurrenceId?: string | null;
  requirementCodes?: string[];
  screenCodes?: string[];
  externalRef?: string | null;
  source?: unknown;
  confidence?: string | null;
  order?: number;
}

const INCLUDE = {
  stakeholder: { select: { id: true, name: true } },
  meetingOccurrence: { select: { id: true, title: true, heldAt: true } },
  decisions: { select: { id: true, title: true }, orderBy: { createdAt: 'asc' } },
} satisfies Prisma.InquiryInclude;

type InquiryRow = Prisma.InquiryGetPayload<{ include: typeof INCLUDE }>;

function toOutput({ meetingOccurrence, ...row }: InquiryRow) {
  return {
    ...row,
    dueDate: dayString(row.dueDate),
    answeredAt: dayString(row.answeredAt),
    meeting: meetingOccurrence,
  };
}

export type InquiryOutput = ReturnType<typeof toOutput>;

const SEARCH_FIELDS = [
  'title', 'body', 'reason', 'assumption', 'category', 'department', 'person',
  'answer', 'response', 'declineReason', 'externalRef',
] as const;

/** 確認事項・ご意見。権限は呼び出し側（コントローラ）で確かめる。 */
@Injectable()
export class InquiryService {
  constructor(private readonly prisma: PrismaService) {}

  async list(projectId: string, query: InquiryQuery): Promise<InquiryOutput[]> {
    const and: Prisma.InquiryWhereInput[] = [];
    if (query.overdue) {
      and.push({ dueDate: { lt: this.today() }, status: { in: OPEN_INQUIRY_STATUSES } });
    }
    const q = query.q?.trim();
    if (q) {
      and.push({ OR: SEARCH_FIELDS.map((f) => ({ [f]: { contains: q, mode: 'insensitive' as const } })) });
    }
    const rows = await this.prisma.inquiry.findMany({
      where: {
        projectId,
        ...(query.kind?.length ? { kind: { in: query.kind } } : {}),
        ...(query.status?.length ? { status: { in: query.status } } : {}),
        ...(query.priority?.length ? { priority: { in: query.priority } } : {}),
        ...(query.department ? { department: query.department } : {}),
        ...(query.person ? { person: query.person } : {}),
        ...(and.length > 0 ? { AND: and } : {}),
      },
      include: INCLUDE,
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map(toOutput);
  }

  async get(id: string): Promise<InquiryOutput> {
    const row = await this.prisma.inquiry.findUnique({ where: { id }, include: INCLUDE });
    if (!row) throw new EntityNotFoundError('Inquiry', id);
    return toOutput(row);
  }

  async create(projectId: string, input: InquiryInput): Promise<InquiryOutput> {
    const title = requireTitle(input.title);
    await this.assertRefs(projectId, input);
    const last = await this.prisma.inquiry.findFirst({
      where: { projectId },
      orderBy: { order: 'desc' },
      select: { order: true },
    });
    const data = this.columns({ order: (last?.order ?? 0) + 1, ...input });
    if (data.status === 'ANSWERED' && !data.answeredAt) data.answeredAt = this.today();
    const row = await this.prisma.inquiry.create({
      data: { ...data, projectId, title },
      include: INCLUDE,
    });
    return toOutput(row);
  }

  async update(id: string, input: InquiryInput): Promise<InquiryOutput> {
    const current = await this.prisma.inquiry.findUnique({ where: { id } });
    if (!current) throw new EntityNotFoundError('Inquiry', id);
    await this.assertRefs(current.projectId, input);

    const data = this.columns(input);
    if (input.title !== undefined) data.title = requireTitle(input.title);

    // 回答を書いたら「回答あり」にする（ご意見は対応の状態で追うので変えない）。
    const kind = input.kind ?? current.kind;
    const pending = current.status === 'DRAFT' || current.status === 'WAITING';
    if (input.status === undefined && kind !== 'FEEDBACK' && pending && input.answer?.trim() && !current.answer) {
      data.status = 'ANSWERED';
    }
    if (input.answeredAt === undefined) {
      const answer = input.answer === undefined ? current.answer : input.answer;
      if (data.status === 'ANSWERED' && !current.answeredAt) data.answeredAt = this.today();
      else if ((data.status === 'DRAFT' || data.status === 'WAITING') && !answer?.trim()) data.answeredAt = null;
    }

    const row = await this.prisma.inquiry.update({ where: { id }, data, include: INCLUDE });
    return toOutput(row);
  }

  async remove(id: string): Promise<void> {
    await this.prisma.inquiry.delete({ where: { id } });
  }

  /** 今日（日本時間）。 */
  private today(): Date {
    return parseJstDay(new Date().toISOString())!;
  }

  private async assertRefs(projectId: string, input: InquiryInput): Promise<void> {
    await assertInProject('Stakeholder', this.prisma.stakeholder, projectId, input.stakeholderId);
    await assertInProject('MeetingOccurrence', this.prisma.meetingOccurrence, projectId, input.meetingOccurrenceId);
  }

  /** 送られた項目だけを DB の列にする（undefined の項目は変えない）。 */
  private columns(input: InquiryInput) {
    return {
      kind: input.kind,
      title: input.title,
      body: input.body,
      reason: input.reason,
      assumption: input.assumption,
      category: emptyToNull(input.category),
      department: emptyToNull(input.department),
      person: emptyToNull(input.person),
      stakeholderId: emptyToNull(input.stakeholderId),
      priority: input.priority,
      dueDate: toJstDay(input.dueDate),
      status: input.status,
      answer: input.answer,
      answeredAt: toJstDay(input.answeredAt),
      response: input.response,
      declineReason: input.declineReason,
      meetingOccurrenceId: emptyToNull(input.meetingOccurrenceId),
      requirementCodes: input.requirementCodes && normalizeCodes(input.requirementCodes),
      screenCodes: input.screenCodes && normalizeCodes(input.screenCodes),
      externalRef: emptyToNull(input.externalRef),
      source: input.source === undefined ? undefined : sourceInput(input.source),
      confidence: input.confidence,
      order: input.order,
    };
  }
}
