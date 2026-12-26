import { normalizeRiskType, riskLifecycle, type Risk, type RiskInput } from '@/lib/risks';

/** 編集中の内容。全項目を文字で持ち、保存するときに整える。画面にない昔の項目も持ち続ける。 */
export interface Draft {
  // 従来項目
  type: string;
  event: string;
  causeCategory: string;
  probability: string;
  impact: string;
  priority: string;
  countermeasure: string;
  needsMtg: string;
  mtgDate: string;
  deadline: string;
  owner: string;
  status: string;
  note: string;
  // PMBOK 追加項目
  categoryId: string;
  subProjectId: string;
  ownerStakeholderId: string;
  reviewMeetingId: string;
  probabilityScore: string; // '' or '1'..'5'
  impactScore: string; // '' or '1'..'5'
  riskType: string; // 'THREAT' | 'OPPORTUNITY'
  strategy: string;
  responsePlan: string;
  contingencyPlan: string;
  trigger: string;
  lifecycle: string;
}

export function riskToDraft(r: Risk | null): Draft {
  return {
    type: r?.type ?? '',
    event: r?.event ?? '',
    causeCategory: r?.causeCategory ?? '',
    probability: r?.probability ?? '',
    impact: r?.impact ?? '',
    priority: r?.priority ?? '',
    countermeasure: r?.countermeasure ?? '',
    needsMtg: r?.needsMtg ?? '',
    mtgDate: r?.mtgDate ?? '',
    deadline: r?.deadline ?? '',
    owner: r?.owner ?? '',
    status: r?.status ?? '',
    note: r?.note ?? '',
    categoryId: r?.categoryId ?? '',
    subProjectId: r?.subProjectId ?? '',
    ownerStakeholderId: r?.ownerStakeholderId ?? '',
    reviewMeetingId: r?.reviewMeetingId ?? '',
    probabilityScore:
      r?.probabilityScore != null ? String(r.probabilityScore) : '',
    impactScore: r?.impactScore != null ? String(r.impactScore) : '',
    riskType: normalizeRiskType(r?.riskType),
    strategy: r?.strategy ?? '',
    // 前の画面や取り込みで countermeasure にだけ書いたものは、続きを書けるように出す
    responsePlan: r?.responsePlan?.trim() ? r.responsePlan : (r?.countermeasure ?? ''),
    contingencyPlan: r?.contingencyPlan ?? '',
    trigger: r?.trigger ?? '',
    lifecycle: r ? riskLifecycle(r) : 'IDENTIFIED',
  };
}

export function draftToInput(d: Draft): RiskInput {
  const t = (v: string) => {
    const s = v.trim();
    return s === '' ? null : s;
  };
  const score = (v: string) => {
    const s = v.trim();
    if (!s) return null;
    const n = Number.parseInt(s, 10);
    return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
  };
  return {
    type: t(d.type),
    event: t(d.event),
    causeCategory: t(d.causeCategory),
    probability: t(d.probability),
    impact: t(d.impact),
    priority: t(d.priority),
    countermeasure: t(d.countermeasure),
    needsMtg: t(d.needsMtg),
    mtgDate: t(d.mtgDate),
    deadline: t(d.deadline),
    owner: t(d.owner),
    status: t(d.status),
    note: t(d.note),
    categoryId: t(d.categoryId),
    subProjectId: t(d.subProjectId),
    ownerStakeholderId: t(d.ownerStakeholderId),
    reviewMeetingId: t(d.reviewMeetingId),
    probabilityScore: score(d.probabilityScore),
    impactScore: score(d.impactScore),
    riskType: normalizeRiskType(d.riskType),
    strategy: t(d.strategy),
    responsePlan: t(d.responsePlan),
    contingencyPlan: t(d.contingencyPlan),
    trigger: t(d.trigger),
    lifecycle: t(d.lifecycle) ?? 'IDENTIFIED',
  };
}
