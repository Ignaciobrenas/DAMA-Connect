-- =============================================================================
-- DAMA-CRM: Idempotent Migration for Stoam Connect n8n Orchestrator Workflows,
-- Inbound Webhook Endpoints, Webhook Event Log, and Outgoing Webhooks
-- =============================================================================

CREATE TABLE IF NOT EXISTS "orchestrator_workflows" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL DEFAULT 'master',
  "name" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "webhookUrl" TEXT,
  "authToken" TEXT,
  "version" TEXT DEFAULT '1.0.0',
  "description" TEXT,
  "tags" TEXT NOT NULL DEFAULT '[]',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "lastModified" TIMESTAMP(3),
  "lastTriggeredAt" TIMESTAMP(3),
  "executionsCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "orchestrator_workflows_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "orchestrator_workflows_tenantId_name_key" ON "orchestrator_workflows"("tenantId", "name");
CREATE INDEX IF NOT EXISTS "orchestrator_workflows_tenantId_isActive_idx" ON "orchestrator_workflows"("tenantId", "isActive");

ALTER TABLE "sync_task_types" ADD COLUMN IF NOT EXISTS "orchestratorWorkflowId" TEXT;
ALTER TABLE "sync_tasks" ADD COLUMN IF NOT EXISTS "mappingId" TEXT;
ALTER TABLE "sync_tasks" ADD COLUMN IF NOT EXISTS "currentExecutionId" TEXT;
ALTER TABLE "sync_tasks" ADD COLUMN IF NOT EXISTS "lastExecutionId" TEXT;

CREATE TABLE IF NOT EXISTS "sync_webhook_endpoints" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL DEFAULT 'master',
  "name" TEXT NOT NULL,
  "connectionId" TEXT NOT NULL,
  "taskTypeId" TEXT NOT NULL,
  "platform" TEXT NOT NULL DEFAULT 'generic',
  "status" TEXT NOT NULL DEFAULT 'active',
  "url" TEXT NOT NULL,
  "accessCode" TEXT,
  "lastReceivedAt" TIMESTAMP(3),
  "receivedCount" INTEGER NOT NULL DEFAULT 0,
  "lastError" TEXT,
  "errorCount" INTEGER NOT NULL DEFAULT 0,
  "config" TEXT DEFAULT '{}',
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sync_webhook_endpoints_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "sync_webhook_endpoints_accessCode_key" ON "sync_webhook_endpoints"("accessCode");
CREATE INDEX IF NOT EXISTS "sync_webhook_endpoints_tenantId_connectionId_idx" ON "sync_webhook_endpoints"("tenantId", "connectionId");
CREATE INDEX IF NOT EXISTS "sync_webhook_endpoints_tenantId_status_idx" ON "sync_webhook_endpoints"("tenantId", "status");

CREATE TABLE IF NOT EXISTS "sync_webhook_events" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL DEFAULT 'master',
  "webhookEndpointId" TEXT NOT NULL,
  "eventType" TEXT,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "responseTime" INTEGER,
  "error" TEXT,
  "payload" TEXT DEFAULT '{}',
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processedAt" TIMESTAMP(3),
  CONSTRAINT "sync_webhook_events_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "sync_webhook_events_tenantId_webhookEndpointId_receivedAt_idx" ON "sync_webhook_events"("tenantId", "webhookEndpointId", "receivedAt");

CREATE TABLE IF NOT EXISTS "sync_outgoing_webhooks" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL DEFAULT 'master',
  "name" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "method" TEXT NOT NULL DEFAULT 'POST',
  "headers" TEXT DEFAULT '{}',
  "payload" TEXT DEFAULT '{}',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "events" TEXT NOT NULL DEFAULT '[]',
  "description" TEXT,
  "secret" TEXT,
  "timeoutSeconds" INTEGER NOT NULL DEFAULT 30,
  "retryAttempts" INTEGER NOT NULL DEFAULT 3,
  "lastTriggered" TIMESTAMP(3),
  "successCount" INTEGER NOT NULL DEFAULT 0,
  "errorCount" INTEGER NOT NULL DEFAULT 0,
  "lastError" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sync_outgoing_webhooks_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "sync_outgoing_webhooks_tenantId_name_key" ON "sync_outgoing_webhooks"("tenantId", "name");
CREATE INDEX IF NOT EXISTS "sync_outgoing_webhooks_tenantId_isActive_idx" ON "sync_outgoing_webhooks"("tenantId", "isActive");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'sync_task_types_orchestratorWorkflowId_fkey'
  ) THEN
    ALTER TABLE "sync_task_types"
      ADD CONSTRAINT "sync_task_types_orchestratorWorkflowId_fkey"
      FOREIGN KEY ("orchestratorWorkflowId") REFERENCES "orchestrator_workflows"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'sync_webhook_endpoints_connectionId_fkey'
  ) THEN
    ALTER TABLE "sync_webhook_endpoints"
      ADD CONSTRAINT "sync_webhook_endpoints_connectionId_fkey"
      FOREIGN KEY ("connectionId") REFERENCES "sync_connections"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'sync_webhook_endpoints_taskTypeId_fkey'
  ) THEN
    ALTER TABLE "sync_webhook_endpoints"
      ADD CONSTRAINT "sync_webhook_endpoints_taskTypeId_fkey"
      FOREIGN KEY ("taskTypeId") REFERENCES "sync_task_types"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'sync_webhook_events_webhookEndpointId_fkey'
  ) THEN
    ALTER TABLE "sync_webhook_events"
      ADD CONSTRAINT "sync_webhook_events_webhookEndpointId_fkey"
      FOREIGN KEY ("webhookEndpointId") REFERENCES "sync_webhook_endpoints"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
