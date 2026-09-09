-- 一次データ所在（DataSourceLocation）と日次ダイジェスト（DailyDigest）に
-- 人による承認の記録（承認日時・承認者メール）を追加する。
-- approvalStatus（UNAPPROVED/NEEDS_REAPPROVAL/APPROVED）はDB上には持たず、
-- approved_at と updated_at の比較でアプリケーション側が導出する。

-- AlterTable
ALTER TABLE "data_source_locations" ADD COLUMN "approved_at" TIMESTAMP(3);
ALTER TABLE "data_source_locations" ADD COLUMN "approved_by_email" TEXT;

-- AlterTable
ALTER TABLE "daily_digests" ADD COLUMN "approved_at" TIMESTAMP(3);
ALTER TABLE "daily_digests" ADD COLUMN "approved_by_email" TEXT;
