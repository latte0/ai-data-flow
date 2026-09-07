-- 一次データ所在マップ（DataSourceLocation）と日次ダイジェスト（DailyDigest）を追加。
-- どちらも「元の情報リソース」への複数リンク（sourceLinks）を持てる。

-- CreateTable
CREATE TABLE "data_source_locations" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "sub_project_id" TEXT,
    "name" TEXT NOT NULL,
    "category" TEXT,
    "path" TEXT,
    "description" TEXT,
    "visibility" TEXT,
    "freshness_note" TEXT,
    "source_links" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "data_source_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_digests" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "digest_date" TIMESTAMP(3) NOT NULL,
    "title" TEXT,
    "content" TEXT NOT NULL,
    "sources" TEXT,
    "source_links" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daily_digests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "daily_digests_project_id_digest_date_key" ON "daily_digests"("project_id", "digest_date");

-- AddForeignKey
ALTER TABLE "data_source_locations" ADD CONSTRAINT "data_source_locations_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_source_locations" ADD CONSTRAINT "data_source_locations_sub_project_id_fkey" FOREIGN KEY ("sub_project_id") REFERENCES "sub_projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_digests" ADD CONSTRAINT "daily_digests_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
