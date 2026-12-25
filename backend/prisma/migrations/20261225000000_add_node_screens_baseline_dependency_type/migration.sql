-- 工程（ノード）⇔画面の紐づけ
CREATE TABLE "flow_node_screens" (
    "id" TEXT NOT NULL,
    "node_id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "label" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "flow_node_screens_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "flow_node_screens_node_id_slug_key" ON "flow_node_screens"("node_id", "slug");
CREATE INDEX "flow_node_screens_slug_idx" ON "flow_node_screens"("slug");
ALTER TABLE "flow_node_screens" ADD CONSTRAINT "flow_node_screens_node_id_fkey" FOREIGN KEY ("node_id") REFERENCES "flow_nodes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- タスクのベースライン（承認時点の計画日程）
ALTER TABLE "tasks" ADD COLUMN "baseline_start_date" TIMESTAMP(3);
ALTER TABLE "tasks" ADD COLUMN "baseline_due_date" TIMESTAMP(3);

-- 依存タイプ（FS/SS/FF/SF）とラグ
CREATE TYPE "TaskDependencyType" AS ENUM ('FS', 'SS', 'FF', 'SF');
ALTER TABLE "task_dependencies" ADD COLUMN "type" "TaskDependencyType" NOT NULL DEFAULT 'FS';
ALTER TABLE "task_dependencies" ADD COLUMN "lag_days" INTEGER NOT NULL DEFAULT 0;
