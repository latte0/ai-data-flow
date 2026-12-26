-- CreateEnum
CREATE TYPE "InquiryKind" AS ENUM ('QUESTION', 'DOCUMENT_REQUEST', 'DECISION_REQUEST', 'FEEDBACK');

-- CreateEnum
CREATE TYPE "InquiryStatus" AS ENUM ('DRAFT', 'WAITING', 'ANSWERED', 'IN_PROGRESS', 'PARTIAL', 'DONE', 'DECLINED', 'NOT_NEEDED');

-- CreateEnum
CREATE TYPE "InquiryPriority" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- CreateEnum
CREATE TYPE "DecisionStatus" AS ENUM ('ACTIVE', 'SUPERSEDED', 'TENTATIVE');

-- CreateTable
CREATE TABLE "inquiries" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "kind" "InquiryKind" NOT NULL DEFAULT 'QUESTION',
    "title" TEXT NOT NULL,
    "body" TEXT,
    "reason" TEXT,
    "assumption" TEXT,
    "category" TEXT,
    "department" TEXT,
    "person" TEXT,
    "stakeholder_id" TEXT,
    "priority" "InquiryPriority" NOT NULL DEFAULT 'MEDIUM',
    "due_date" TIMESTAMP(3),
    "status" "InquiryStatus" NOT NULL DEFAULT 'DRAFT',
    "answer" TEXT,
    "answered_at" TIMESTAMP(3),
    "response" TEXT,
    "decline_reason" TEXT,
    "meeting_occurrence_id" TEXT,
    "requirement_codes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "screen_codes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "external_ref" TEXT,
    "source" JSONB,
    "confidence" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inquiries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "decisions" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "detail" TEXT,
    "reason" TEXT,
    "rejected" TEXT,
    "decided_by" TEXT,
    "decided_at" TIMESTAMP(3),
    "meeting_occurrence_id" TEXT,
    "status" "DecisionStatus" NOT NULL DEFAULT 'ACTIVE',
    "supersedes_id" TEXT,
    "inquiry_id" TEXT,
    "requirement_codes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "screen_codes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "external_ref" TEXT,
    "source" JSONB,
    "confidence" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "decisions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "inquiries_project_id_kind_idx" ON "inquiries"("project_id", "kind");

-- CreateIndex
CREATE INDEX "inquiries_meeting_occurrence_id_idx" ON "inquiries"("meeting_occurrence_id");

-- CreateIndex
CREATE UNIQUE INDEX "inquiries_project_id_external_ref_key" ON "inquiries"("project_id", "external_ref");

-- CreateIndex
CREATE INDEX "decisions_project_id_status_idx" ON "decisions"("project_id", "status");

-- CreateIndex
CREATE INDEX "decisions_supersedes_id_idx" ON "decisions"("supersedes_id");

-- CreateIndex
CREATE INDEX "decisions_inquiry_id_idx" ON "decisions"("inquiry_id");

-- CreateIndex
CREATE INDEX "decisions_meeting_occurrence_id_idx" ON "decisions"("meeting_occurrence_id");

-- CreateIndex
CREATE UNIQUE INDEX "decisions_project_id_external_ref_key" ON "decisions"("project_id", "external_ref");

-- AddForeignKey
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_stakeholder_id_fkey" FOREIGN KEY ("stakeholder_id") REFERENCES "stakeholders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_meeting_occurrence_id_fkey" FOREIGN KEY ("meeting_occurrence_id") REFERENCES "meeting_occurrences"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "decisions" ADD CONSTRAINT "decisions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "decisions" ADD CONSTRAINT "decisions_meeting_occurrence_id_fkey" FOREIGN KEY ("meeting_occurrence_id") REFERENCES "meeting_occurrences"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "decisions" ADD CONSTRAINT "decisions_inquiry_id_fkey" FOREIGN KEY ("inquiry_id") REFERENCES "inquiries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "decisions" ADD CONSTRAINT "decisions_supersedes_id_fkey" FOREIGN KEY ("supersedes_id") REFERENCES "decisions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

