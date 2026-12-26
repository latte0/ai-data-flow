-- 画面一覧・画面ごとの仕様と画像、ナレッジ文書の日付・版・出どころ・確かさ（どちらも追加だけ）
-- CreateEnum
CREATE TYPE "ScreenStatus" AS ENUM ('PLANNED', 'DESIGNED', 'BUILT');

-- AlterTable
ALTER TABLE "KnowledgeDocument" ADD COLUMN     "confidence" TEXT,
ADD COLUMN     "docDate" TIMESTAMP(3),
ADD COLUMN     "externalRef" TEXT,
ADD COLUMN     "isLatest" BOOLEAN,
ADD COLUMN     "source" JSONB,
ADD COLUMN     "version" TEXT;

-- CreateTable
CREATE TABLE "screens" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "path" TEXT,
    "purpose" TEXT,
    "status" "ScreenStatus" NOT NULL DEFAULT 'PLANNED',
    "role_names" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "items" JSONB NOT NULL DEFAULT '[]',
    "actions" JSONB NOT NULL DEFAULT '[]',
    "rules" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "open_questions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "requirement_codes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "flow_names" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "table_names" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "external_ref" TEXT,
    "source" JSONB,
    "confidence" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "screens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "screen_images" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "screen_id" TEXT NOT NULL,
    "blob_url" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "caption" TEXT,
    "mime_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL DEFAULT 0,
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "screen_images_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "screens_project_id_code_key" ON "screens"("project_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "screens_project_id_external_ref_key" ON "screens"("project_id", "external_ref");

-- CreateIndex
CREATE INDEX "screen_images_project_id_idx" ON "screen_images"("project_id");

-- CreateIndex
CREATE INDEX "screen_images_screen_id_order_idx" ON "screen_images"("screen_id", "order");

-- CreateIndex
CREATE INDEX "KnowledgeDocument_projectId_externalRef_idx" ON "KnowledgeDocument"("projectId", "externalRef");

-- AddForeignKey
ALTER TABLE "screens" ADD CONSTRAINT "screens_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "screen_images" ADD CONSTRAINT "screen_images_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "screen_images" ADD CONSTRAINT "screen_images_screen_id_fkey" FOREIGN KEY ("screen_id") REFERENCES "screens"("id") ON DELETE CASCADE ON UPDATE CASCADE;
