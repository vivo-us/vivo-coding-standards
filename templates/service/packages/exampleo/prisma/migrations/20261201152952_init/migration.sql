-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "core";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "exampleo";

-- CreateTable
CREATE TABLE "exampleo"."projects" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "description" VARCHAR(2000),
    "homepage_url" VARCHAR(2048),
    "homepage_status" VARCHAR(20),
    "homepage_checked_at" TIMESTAMP(3),
    "api_token_sealed" TEXT,
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" UUID NOT NULL,
    "updated_by" UUID NOT NULL,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exampleo"."project_activity" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "action" VARCHAR(20) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_activity_pkey" PRIMARY KEY ("id","created_at")
) PARTITION BY RANGE ("created_at");

-- CreateTable
CREATE TABLE "exampleo"."idempotency_keys" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "key" VARCHAR(255) NOT NULL,
    "method" VARCHAR(10) NOT NULL,
    "path" VARCHAR(2048) NOT NULL,
    "request_hash" CHAR(64) NOT NULL,
    "status_code" INTEGER,
    "response_body" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exampleo"."realtime_outbox" (
    "id" BIGSERIAL NOT NULL,
    "rooms" TEXT[],
    "message" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "claimed_at" TIMESTAMP(3),
    "claimed_by" VARCHAR(255),

    CONSTRAINT "realtime_outbox_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core"."core_outbox" (
    "id" UUID NOT NULL,
    "destination" VARCHAR(64) NOT NULL,
    "payload" JSONB NOT NULL,
    "traceparent" VARCHAR(64),
    "tracestate" VARCHAR(512),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "next_attempt_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "claimed_at" TIMESTAMP(3),
    "claimed_by" VARCHAR(255),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "last_error" VARCHAR(1000),
    "dead_lettered_at" TIMESTAMP(3),

    CONSTRAINT "core_outbox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "projects_organization_id_id_idx" ON "exampleo"."projects"("organization_id", "id");

-- CreateIndex
CREATE INDEX "projects_archived_at_idx" ON "exampleo"."projects"("archived_at");

-- CreateIndex
CREATE INDEX "projects_homepage_checked_at_idx" ON "exampleo"."projects"("homepage_checked_at");

-- CreateIndex
CREATE INDEX "project_activity_project_id_id_idx" ON "exampleo"."project_activity"("project_id", "id");

-- CreateIndex
CREATE INDEX "idempotency_keys_expires_at_idx" ON "exampleo"."idempotency_keys"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_keys_user_id_key_key" ON "exampleo"."idempotency_keys"("user_id", "key");

-- AddForeignKey
ALTER TABLE "exampleo"."project_activity" ADD CONSTRAINT "project_activity_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "exampleo"."projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Raw SQL Prisma cannot express. Range partitioning is on the CREATE TABLE
-- above; the projectActivityPartitions job creates the monthly partitions.
-- The SDK reaper scans pending outbox rows only, as @tereo-io/sdk's outboxTableSql.
CREATE INDEX "core_outbox_pending_idx" ON "core"."core_outbox"("next_attempt_at") WHERE "dead_lettered_at" IS NULL;
