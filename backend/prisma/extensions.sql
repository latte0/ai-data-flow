-- 本番デプロイは prisma db push を使うため、マイグレーション内の CREATE EXTENSION は実行されない。
-- RAG 検索の similarity() に必要な拡張を、db push の前にここで用意する（既にあれば何もしない）。
CREATE EXTENSION IF NOT EXISTS pg_trgm;
