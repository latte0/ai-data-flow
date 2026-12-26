// テスト用の見本（架空の会社）。
import type { Inquiry } from './inquiries';

export const inquiry = (over: Partial<Inquiry> = {}): Inquiry => ({
  id: 'i1', projectId: 'p1', kind: 'QUESTION', title: '締め時間はいつですか', body: null, reason: null, assumption: null,
  category: null, department: '営業部', person: '山田', stakeholderId: null, priority: 'MEDIUM', dueDate: null,
  status: 'WAITING', answer: null, answeredAt: null, response: null, declineReason: null, meetingOccurrenceId: null,
  requirementCodes: [], screenCodes: [], externalRef: null, source: null, confidence: null, order: 0, createdAt: '', updatedAt: '',
  stakeholder: null, meeting: null, decisions: [], ...over,
});
