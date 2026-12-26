// ナレッジ文書を全文で読む・直すための API クライアント。
//   GET   /api/projects/:id/knowledge/documents → 一覧（全文は含まない）
//   GET   /api/knowledge-documents/:id          → 1件（全文つき）
//   PATCH /api/knowledge-documents/:id          → 送った項目だけ更新

import type { KnowledgeDocument } from './knowledge'
import type { Confidence, RecordSource } from './provenance'
import { responseMessage } from './response-message'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5021'

export interface KnowledgeDocumentDetail extends KnowledgeDocument {
  /** 資料の日付（YYYY-MM-DD） */
  docDate: string | null
  version: string | null
  /** true=最新 / false=旧版 / null=未設定 */
  isLatest: boolean | null
  externalRef: string | null
  source: RecordSource | null
  confidence: Confidence | null
}

export interface KnowledgeDocumentListItem extends KnowledgeDocumentDetail {
  hasContent: boolean
}

export interface KnowledgeDocumentContent extends KnowledgeDocumentDetail {
  contentText: string | null
  contentHash: string
}

export interface KnowledgeDocumentPatch {
  title?: string
  summary?: string | null
  contentText?: string | null
  baseContentHash?: string
  docDate?: string | null
  version?: string | null
  isLatest?: boolean | null
  externalRef?: string | null
  source?: RecordSource | null
  confidence?: Confidence | null
}

function headers(): Record<string, string> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null
  return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }
}

async function request<T>(path: string, fallback: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_URL}/api/${path}`, { ...init, headers: headers() })
  if (!res.ok) throw new Error(await responseMessage(res, fallback))
  return res.json() as Promise<T>
}

export const knowledgeDocumentApi = {
  list: (projectId: string) =>
    request<KnowledgeDocumentListItem[]>(
      `projects/${projectId}/knowledge/documents`,
      '文書の一覧を読み込めませんでした',
    ),
  get: (id: string) =>
    request<KnowledgeDocumentContent>(`knowledge-documents/${id}`, '文書を読み込めませんでした'),
  update: (id: string, patch: KnowledgeDocumentPatch) =>
    request<KnowledgeDocumentDetail & { contentHash?: string }>(
      `knowledge-documents/${id}`,
      '保存できませんでした',
      { method: 'PATCH', body: JSON.stringify(patch) },
    ),
}

export const documentHref = (projectId: string, documentId: string, line?: number) =>
  `/dashboard/projects/${projectId}/knowledge/documents/${documentId}${line ? `#L${line}` : ''}`
