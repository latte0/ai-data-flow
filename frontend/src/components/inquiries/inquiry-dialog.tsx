'use client';

import { useMemo, useState } from 'react';
import { Loader2, MessageCircleQuestion, Save, Trash2 } from 'lucide-react';
import {
  ErrorNote, Field, RecordModal, SharedFields, inputClass, primaryButton, subtleButton, type SharedDraft,
} from '@/components/records/record-modal';
import { useReadOnly } from '@/components/read-only-context';
import {
  INQUIRY_KINDS, KIND_META, PRIORITY_META, inquiryApi, statusLabel, statusOptions,
  type Inquiry, type InquiryInput, type InquiryKind, type InquiryPriority, type InquiryStatus,
} from '@/lib/inquiries';
import { parseCodes, shortDate } from '@/lib/record-fields';
import type { MeetingOccurrence } from '@/lib/meeting-occurrences';
import type { Stakeholder } from '@/lib/stakeholders';

interface Draft extends SharedDraft {
  kind: InquiryKind;
  title: string;
  body: string;
  reason: string;
  assumption: string;
  category: string;
  department: string;
  person: string;
  stakeholderId: string;
  priority: InquiryPriority;
  dueDate: string;
  status: InquiryStatus;
  answer: string;
  answeredAt: string;
  response: string;
  declineReason: string;
  meetingOccurrenceId: string;
}

function toDraft(row: Inquiry | null, kind: InquiryKind): Draft {
  return {
    kind: row?.kind ?? kind,
    title: row?.title ?? '',
    body: row?.body ?? '',
    reason: row?.reason ?? '',
    assumption: row?.assumption ?? '',
    category: row?.category ?? '',
    department: row?.department ?? '',
    person: row?.person ?? '',
    stakeholderId: row?.stakeholderId ?? '',
    priority: row?.priority ?? 'MEDIUM',
    dueDate: row?.dueDate ?? '',
    status: row?.status ?? 'DRAFT',
    answer: row?.answer ?? '',
    answeredAt: row?.answeredAt ?? '',
    response: row?.response ?? '',
    declineReason: row?.declineReason ?? '',
    meetingOccurrenceId: row?.meetingOccurrenceId ?? '',
    requirementCodes: row?.requirementCodes.join('、') ?? '',
    screenCodes: row?.screenCodes.join('、') ?? '',
    externalRef: row?.externalRef ?? '',
    sourceTitle: row?.source?.title ?? '',
    sourceDate: row?.source?.date ?? '',
    sourcePlace: row?.source?.place ?? '',
    confidence: row?.confidence ?? '',
  };
}

/** 変えた項目だけを送る（ほかの人が同じ時に直した項目を戻さないため）。 */
function toInput(draft: Draft, initial: Draft | null): InquiryInput {
  const { requirementCodes, screenCodes, sourceTitle, sourceDate, sourcePlace, title, kind, priority, status, confidence, ...texts } = draft;
  const all: InquiryInput = {
    ...Object.fromEntries(Object.entries(texts).map(([k, v]) => [k, v.trim() || null])),
    title: title.trim(),
    kind,
    priority,
    status,
    confidence: confidence || null,
    requirementCodes: parseCodes(requirementCodes),
    screenCodes: parseCodes(screenCodes),
    source: { title: sourceTitle, date: sourceDate, place: sourcePlace },
  };
  if (!initial) return all;
  const before = toInput(initial, null);
  return Object.fromEntries(
    Object.entries(all).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(before[k as keyof InquiryInput])),
  );
}

export function InquiryDialog({
  projectId,
  inquiry,
  defaultKind,
  meetings,
  stakeholders,
  onSaved,
  onDelete,
  onClose,
}: {
  projectId: string;
  /** null なら新しく足す */
  inquiry: Inquiry | null;
  defaultKind: InquiryKind;
  meetings: MeetingOccurrence[];
  stakeholders: Stakeholder[];
  onSaved: (row: Inquiry) => void;
  onDelete: (row: Inquiry) => void;
  onClose: () => void;
}) {
  const { canEdit } = useReadOnly();
  const [initial] = useState(() => toDraft(inquiry, defaultKind));
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(initial), [draft, initial]);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const isFeedback = draft.kind === 'FEEDBACK';

  const close = () => {
    if (dirty && !confirm('保存していない内容があります。閉じますか？')) return;
    onClose();
  };

  const save = async () => {
    if (!draft.title.trim()) {
      setError('題名を入れてください');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      onSaved(
        inquiry
          ? await inquiryApi.update(inquiry.id, toInput(draft, initial))
          : await inquiryApi.create(projectId, toInput(draft, null)),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存できませんでした');
      setSaving(false);
    }
  };

  const area = (key: 'body' | 'reason' | 'assumption' | 'answer' | 'response' | 'declineReason', rows = 2) => (
    <textarea value={draft[key]} onChange={(e) => set(key, e.target.value)} rows={rows} className={`${inputClass} resize-y`} />
  );

  return (
    <RecordModal
      title={inquiry ? inquiry.title : `${KIND_META[draft.kind].label}を追加`}
      icon={<MessageCircleQuestion className="h-4 w-4 flex-shrink-0 text-blue-600" />}
      onClose={close}
      footer={
        <>
          {inquiry && canEdit && (
            <button type="button" onClick={() => onDelete(inquiry)} className="mr-auto inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-sm text-red-600 hover:bg-red-50">
              <Trash2 className="h-4 w-4" />
              削除
            </button>
          )}
          <button type="button" onClick={close} className={subtleButton}>{canEdit ? 'キャンセル' : '閉じる'}</button>
          {canEdit && (
            <button type="button" onClick={() => void save()} disabled={saving || (!!inquiry && !dirty)} className={primaryButton}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              保存
            </button>
          )}
        </>
      }
    >
      <ErrorNote>{error}</ErrorNote>
      <fieldset disabled={!canEdit} className="min-w-0 space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="種類">
            <select
              value={draft.kind}
              onChange={(e) => {
                const kind = e.target.value as InquiryKind;
                // 選べない状態になるときは、最初の状態に戻す
                setDraft((d) => ({ ...d, kind, status: statusOptions(kind).includes(d.status) ? d.status : 'DRAFT' }));
              }}
              className={inputClass}
            >
              {INQUIRY_KINDS.map((k) => <option key={k} value={k}>{KIND_META[k].label}</option>)}
            </select>
          </Field>
          <Field label="状態">
            <select value={draft.status} onChange={(e) => set('status', e.target.value as InquiryStatus)} className={inputClass}>
              {statusOptions(draft.kind, draft.status).map((s) => <option key={s} value={s}>{statusLabel(s, draft.kind)}</option>)}
            </select>
          </Field>
          <Field label="優先度">
            <select value={draft.priority} onChange={(e) => set('priority', e.target.value as InquiryPriority)} className={inputClass}>
              {(Object.keys(PRIORITY_META) as InquiryPriority[]).map((p) => <option key={p} value={p}>{PRIORITY_META[p].label}</option>)}
            </select>
          </Field>
        </div>
        <Field label="題名" required>
          <input
            value={draft.title}
            onChange={(e) => set('title', e.target.value)}
            maxLength={500}
            placeholder={isFeedback ? '例：文字を大きくしてほしい' : '例：注文の締め時間は何時ですか'}
            className={inputClass}
          />
        </Field>
        <Field label={isFeedback ? 'ご意見の内容' : '本文'}>{area('body', 3)}</Field>
        {!isFeedback && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="聞く理由">{area('reason')}</Field>
            <Field label="こちらの想定">{area('assumption')}</Field>
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="部署"><input list="inquiry-departments" value={draft.department} onChange={(e) => set('department', e.target.value)} placeholder="例：営業部" className={inputClass} /></Field>
          <Field label="相手の名前"><input list="inquiry-people" value={draft.person} onChange={(e) => set('person', e.target.value)} placeholder="例：山田" className={inputClass} /></Field>
          <Field label="ステークホルダー">
            <select
              value={draft.stakeholderId}
              onChange={(e) => {
                const hit = stakeholders.find((s) => s.id === e.target.value);
                setDraft((d) => ({
                  ...d,
                  stakeholderId: e.target.value,
                  person: d.person || hit?.name || '',
                  department: d.department || hit?.affiliation || '',
                }));
              }}
              className={inputClass}
            >
              <option value="">（結ばない）</option>
              {stakeholders.map((s) => <option key={s.id} value={s.id}>{[s.name, s.affiliation].filter(Boolean).join('／')}</option>)}
            </select>
          </Field>
          <Field label="会議">
            <select value={draft.meetingOccurrenceId} onChange={(e) => set('meetingOccurrenceId', e.target.value)} className={inputClass}>
              <option value="">（結ばない）</option>
              {meetings.map((m) => <option key={m.id} value={m.id}>{[shortDate(m.heldAt), m.title].filter(Boolean).join(' ')}</option>)}
            </select>
          </Field>
          <Field label="期限"><input type="date" value={draft.dueDate} onChange={(e) => set('dueDate', e.target.value)} className={inputClass} /></Field>
          <Field label="分類"><input list="inquiry-categories" value={draft.category} onChange={(e) => set('category', e.target.value)} placeholder="例：受注" className={inputClass} /></Field>
        </div>
        {!isFeedback && (
          <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
            <Field label="回答">{area('answer', 3)}</Field>
            <Field label="回答日"><input type="date" value={draft.answeredAt} onChange={(e) => set('answeredAt', e.target.value)} className={inputClass} /></Field>
          </div>
        )}
        <Field label="対応の内容">{area('response')}</Field>
        {(draft.status === 'DECLINED' || draft.declineReason) && <Field label="見送りの理由">{area('declineReason')}</Field>}
        <SharedFields draft={draft} set={(key, value) => set(key, value as Draft[typeof key])} />
      </fieldset>
    </RecordModal>
  );
}
