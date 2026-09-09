/**
 * 人による承認状態を、承認日時と更新日時の比較から導出する純関数。
 *
 * 承認（approve）は承認日時と更新日時を同一の Date インスタンスで同時にセットするため、
 * 承認直後は APPROVED になる。その後、通常の update() で updatedAt だけが進むと
 * NEEDS_REAPPROVAL に落ちる（＝「承認後に書き換えられた」を機械的に検知する）。
 *
 * DataSourceLocation・DailyDigest など、複数エンティティが同じ承認モデルを持つため
 * ドメイン層に共有関数として置く。
 */
export type ApprovalStatus = 'UNAPPROVED' | 'NEEDS_REAPPROVAL' | 'APPROVED';

export function computeApprovalStatus(
  approvedAt: Date | null,
  updatedAt: Date,
): ApprovalStatus {
  if (!approvedAt) return 'UNAPPROVED';
  return updatedAt.getTime() > approvedAt.getTime()
    ? 'NEEDS_REAPPROVAL'
    : 'APPROVED';
}
