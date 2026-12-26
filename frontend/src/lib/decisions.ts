// 決定の記録（Decision）。状態の呼び名、前後のつながり、API。

import { requestJson, type Confidence, type MeetingRef, type RecordSource } from '@/lib/record-fields';

export type DecisionStatus = 'ACTIVE' | 'SUPERSEDED' | 'TENTATIVE';

export interface DecisionLink {
  id: string;
  title: string;
  status: DecisionStatus;
  decidedAt: string | null;
}

export interface Decision {
  id: string;
  projectId: string;
  title: string;
  detail: string | null;
  reason: string | null;
  rejected: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  meetingOccurrenceId: string | null;
  status: DecisionStatus;
  supersedesId: string | null;
  inquiryId: string | null;
  requirementCodes: string[];
  screenCodes: string[];
  externalRef: string | null;
  source: RecordSource | null;
  confidence: Confidence | null;
  order: number;
  createdAt: string;
  updatedAt: string;
  meeting: MeetingRef | null;
  inquiry: { id: string; title: string; kind: string } | null;
  supersedes: DecisionLink | null;
  supersededBy: DecisionLink[];
}

export type DecisionInput = Partial<
  Omit<Decision, 'id' | 'projectId' | 'createdAt' | 'updatedAt' | 'meeting' | 'inquiry' | 'supersedes' | 'supersededBy'>
>;

export const DECISION_STATUS_META: Record<DecisionStatus, { label: string; className: string }> = {
  ACTIVE: { label: '有効', className: 'bg-green-50 text-green-800 border-green-300' },
  TENTATIVE: { label: '仮', className: 'bg-amber-50 text-amber-800 border-amber-300' },
  SUPERSEDED: { label: '置き換え済み', className: 'bg-slate-100 text-slate-500 border-slate-300' },
};
export const DECISION_STATUSES = Object.keys(DECISION_STATUS_META) as DecisionStatus[];

/** 決定の移り変わりを古い順に返す（前の決定 → この決定 → 次の決定）。 */
export function decisionChain(rows: Decision[], id: string): Decision[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const self = byId.get(id);
  if (!self) return [];
  const seen = new Set([id]);
  const before: Decision[] = [];
  for (let at = self.supersedesId; at && byId.has(at) && !seen.has(at); at = byId.get(at)!.supersedesId) {
    seen.add(at);
    before.unshift(byId.get(at)!);
  }
  const after: Decision[] = [];
  const follow = (from: string) => {
    for (const next of rows) {
      if (next.supersedesId !== from || seen.has(next.id)) continue;
      seen.add(next.id);
      after.push(next);
      follow(next.id);
    }
  };
  follow(id);
  return [...before, self, ...after];
}

const fold = (s: string) => s.normalize('NFKC').toLowerCase();

export function matchesDecision(row: Decision, status: DecisionStatus | '', q: string): boolean {
  if (status && row.status !== status) return false;
  const words = fold(q).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = fold(
    [
      row.title, row.detail, row.reason, row.rejected, row.decidedBy, row.externalRef,
      row.meeting?.title, ...row.requirementCodes, ...row.screenCodes,
    ].filter(Boolean).join('\n'),
  );
  return words.every((w) => text.includes(w));
}

export const decisionApi = {
  list: (projectId: string) => requestJson<Decision[]>('GET', `/projects/${projectId}/decisions`),
  create: (projectId: string, input: DecisionInput) =>
    requestJson<Decision>('POST', `/projects/${projectId}/decisions`, input),
  createMany: (projectId: string, items: DecisionInput[]) =>
    requestJson<Decision[]>('POST', `/projects/${projectId}/decisions/bulk`, { items }),
  update: (id: string, input: DecisionInput) => requestJson<Decision>('PATCH', `/decisions/${id}`, input),
  remove: (id: string) => requestJson<void>('DELETE', `/decisions/${id}`),
};
