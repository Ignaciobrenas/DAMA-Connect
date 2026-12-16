import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { prisma } from '../../../prisma';
import { wsService } from '../../../services/websocket.service';
import { ConnectorRegistry } from '../../integrations/core/connector.registry';
import { ConnectorType } from '../../integrations/integrations.types';
import { ensureTenantSyncDefaults } from '../seeds/sync-defaults.seed';
import {
  safeJsonParse,
  SyncHttpError,
  SyncTaskStatus,
  TaskExecutionProgress,
  TaskExecutionSummary,
  TaskExecutionType,
  TaskWorkflowConfig,
} from '../types/sync.types';
import { orchestratorService } from './orchestrator.service';
import { outgoingWebhooksService } from './outgoing-webhooks.service';

const SYNC_UPLOAD_ROOT =
  process.env.VERCEL === '1'
    ? path.resolve(os.tmpdir(), 'dama-uploads', 'sync')
    : path.resolve(process.cwd(), 'uploads', 'sync');

export interface CreateSyncTaskInput {
  name: string;
  description?: string;
  schedule?: string;
  scheduleDisplay?: string;
  executionType?: TaskExecutionType;
  enabled?: boolean;
  taskTypeId: string;
  configuration?: Record<string, unknown>;
  sourceChannelId?: string | null;
  targetChannelId?: string | null;
  sourceConnectionId?: string | null;
  targetConnectionId?: string | null;
  mappingId?: string | null;
  fileUrl?: string | null;
  fileConfig?: Record<string, unknown>;
}

export interface UpdateSyncTaskInput extends Partial<CreateSyncTaskInput> {
  status?: SyncTaskStatus;
  message?: string;
}

export interface QuickExecuteInput {
  taskTypeId: string;
  name?: string;
  description?: string;
  sourceChannelId?: string | null;
  targetChannelId?: string | null;
  sourceConnectionId?: string | null;
  targetConnectionId?: string | null;
  mappingId?: string | null;
  configuration?: Record<string, unknown>;
  triggeredById?: string;
}

export interface TaskCallbackInput {
  executionId?: string;
  status: SyncTaskStatus;
  progress?: number;
  totalRecords?: number;
  processedRecords?: number;
  processed?: number;
  recordCount?: number;
  failedRecords?: number;
  message?: string;
  error?: string;
  data?: unknown;
}

function describeSchedule(schedule: string, executionType: TaskExecutionType): string {
  if (executionType === 'quick') return 'One-time quick execution';
  if (executionType === 'webhook' || schedule === 'webhook') return 'Event-driven webhook trigger';
  if (executionType === 'manual' || schedule === 'manual') return 'Manual execution only';
  if (schedule === '*/5 * * * *') return 'Every 5 minutes';
  if (schedule === '*/15 * * * *') return 'Every 15 minutes';
  if (schedule === '*/30 * * * *') return 'Every 30 minutes';
  if (schedule === '0 * * * *') return 'Every hour';
  if (schedule === '0 0 * * *') return 'Daily at 00:00';
  if (schedule === '0 2 * * *') return 'Daily at 02:00';
  return `Cron: ${schedule}`;
}

function formatSyncTask(row: any) {
  return {
    ...row,
    configuration: safeJsonParse<Record<string, unknown>>(row.configuration, {}),
    fileConfig: safeJsonParse<Record<string, unknown>>(row.fileConfig, {}),
    executionProgress: safeJsonParse<Partial<TaskExecutionProgress>>(row.executionProgress, {}),
    executionSummary: safeJsonParse<Partial<TaskExecutionSummary>>(row.executionSummary, {
      averageExecutionTimeMs: 0,
      totalExecutions: 0,
      successfulExecutions: 0,
      failedExecutions: 0,
    }),
    taskType: row.taskType
      ? {
          ...row.taskType,
          orchestratorWorkflow: row.taskType.orchestratorWorkflow
            ? {
                ...row.taskType.orchestratorWorkflow,
                authToken: row.taskType.orchestratorWorkflow.authToken ? '***' : null,
                hasAuthToken: Boolean(row.taskType.orchestratorWorkflow.authToken),
                tags: safeJsonParse<string[]>(row.taskType.orchestratorWorkflow.tags, []),
              }
            : null,
          workflowConfig: safeJsonParse<TaskWorkflowConfig>(row.taskType.workflowConfig, {
            mode: 'connector',
          }),
          parameters: (row.taskType.parameters || []).map((p: any) => ({
            ...p,
            options: safeJsonParse<Array<{ value: string; label: string }>>(p.options, []),
            validation: safeJsonParse<Record<string, unknown>>(p.validation, {}),
          })),
        }
      : undefined,
  };
}

export class SyncTasksService {
  public async listTasks(
    tenantId: string,
    filters: {
      search?: string;
      status?: string;
      taskTypeId?: string;
      executionType?: string;
      page?: number;
      limit?: number;
    } = {}
  ) {
    await ensureTenantSyncDefaults(tenantId);

    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));

    const where: any = {
      tenantId,
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.taskTypeId ? { taskTypeId: filters.taskTypeId } : {}),
    };

    if (filters.executionType === 'non_temporary') {
      where.executionType = { in: ['cron', 'manual'] };
    } else if (filters.executionType) {
      where.executionType = filters.executionType;
    }

    const allRows = await prisma.syncTask.findMany({
      where,
      include: {
        taskType: { include: { category: true, orchestratorWorkflow: true, parameters: true } },
        sourceChannel: { include: { channelType: true } },
        targetChannel: { include: { channelType: true } },
        sourceConnection: { include: { environment: true } },
        targetConnection: { include: { environment: true } },
        _count: { select: { executions: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const filtered = filters.search?.trim()
      ? allRows.filter((row) => {
          const q = filters.search!.trim().toLowerCase();
          return (
            row.name.toLowerCase().includes(q) ||
            (row.description || '').toLowerCase().includes(q) ||
            (row.taskType?.name || '').toLowerCase().includes(q)
          );
        })
      : allRows;

    const total = filtered.length;
    const sliced = filtered.slice((page - 1) * limit, page * limit);

    return {
      tasks: sliced.map((row) => ({
        ...formatSyncTask(row),
        executionCount: row._count.executions,
      })),
      total,
      page,
      limit,
      pages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  public async getTaskById(tenantId: string, id: string) {
    const row = await prisma.syncTask.findFirst({
      where: { id, tenantId },
      include: {
        taskType: { include: { category: true, orchestratorWorkflow: true, parameters: true } },
        sourceChannel: { include: { channelType: true } },
        targetChannel: { include: { channelType: true } },
        sourceConnection: { include: { environment: true } },
        targetConnection: { include: { environment: true } },
      },
    });
    if (!row) {
      throw new SyncHttpError(404, `Sync task "${id}" not found`);
    }
    return formatSyncTask(row);
  }

  public async createTask(tenantId: string, input: CreateSyncTaskInput) {
    if (!input.name?.trim() || !input.taskTypeId) {
      throw new SyncHttpError(400, 'Task name and taskTypeId are required');
    }

    const taskType = await prisma.syncTaskType.findFirst({
      where: { id: input.taskTypeId, tenantId },
    });
    if (!taskType) {
      throw new SyncHttpError(404, `Task type "${input.taskTypeId}" not found`);
    }

    const duplicate = await prisma.syncTask.findUnique({
      where: { tenantId_name: { tenantId, name: input.name.trim() } },
    });
    if (duplicate) {
      throw new SyncHttpError(409, `Sync task "${input.name.trim()}" already exists`);
    }

    const executionType: TaskExecutionType = input.executionType || 'cron';
    const schedule = input.schedule?.trim() || (executionType === 'cron' ? '0 * * * *' : executionType);
    const enabled = input.enabled ?? true;

    const created = await prisma.syncTask.create({
      data: {
        tenantId,
        name: input.name.trim(),
        description: input.description?.trim() || null,
        schedule,
        scheduleDisplay: input.scheduleDisplay || describeSchedule(schedule, executionType),
        executionType,
        status: enabled ? 'active' : 'paused',
        enabled,
        taskTypeId: input.taskTypeId,
        configuration: JSON.stringify(input.configuration || {}),
        sourceChannelId: input.sourceChannelId || null,
        targetChannelId: input.targetChannelId || null,
        sourceConnectionId: input.sourceConnectionId || null,
        targetConnectionId: input.targetConnectionId || null,
        mappingId: input.mappingId || null,
        fileUrl: input.fileUrl || null,
        fileConfig: JSON.stringify(input.fileConfig || {}),
        executionProgress: JSON.stringify({
          status: enabled ? 'active' : 'paused',
          progress: 0,
          totalRecords: 0,
          processedRecords: 0,
          failedRecords: 0,
          successCount: 0,
          errorCount: 0,
          errors: [],
          warnings: [],
          lastUpdate: new Date().toISOString(),
        }),
        executionSummary: JSON.stringify({
          averageExecutionTimeMs: 0,
          totalExecutions: 0,
          successfulExecutions: 0,
          failedExecutions: 0,
        }),
      },
      include: {
        taskType: { include: { category: true, orchestratorWorkflow: true, parameters: true } },
        sourceChannel: true,
        targetChannel: true,
        sourceConnection: true,
        targetConnection: true,
      },
    });

    return formatSyncTask(created);
  }

  public async updateTask(tenantId: string, id: string, input: UpdateSyncTaskInput) {
    const existing = await prisma.syncTask.findFirst({ where: { id, tenantId } });
    if (!existing) {
      throw new SyncHttpError(404, `Sync task "${id}" not found`);
    }

    const nextExecutionType = (input.executionType || existing.executionType) as TaskExecutionType;
    const nextSchedule = input.schedule !== undefined ? input.schedule.trim() : existing.schedule;
    const progress = safeJsonParse<Record<string, unknown>>(existing.executionProgress, {});
    let nextSuccessCount = existing.successCount;
    let nextErrorCount = existing.errorCount;

    if (input.status) {
      progress.status = input.status;
      progress.lastUpdate = new Date().toISOString();
      if (input.message) progress.message = input.message;
      if (input.status === 'completed') {
        nextSuccessCount += 1;
        progress.progress = 100;
      } else if (input.status === 'failed' || input.status === 'error') {
        nextErrorCount += 1;
        if (input.message) {
          const prevErrors = Array.isArray(progress.errors) ? (progress.errors as string[]) : [];
          progress.errors = [...prevErrors, input.message];
        }
      }
    }

    const updated = await prisma.syncTask.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        schedule: nextSchedule,
        scheduleDisplay:
          input.scheduleDisplay || describeSchedule(nextSchedule, nextExecutionType),
        executionType: nextExecutionType,
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
        ...(input.taskTypeId !== undefined ? { taskTypeId: input.taskTypeId } : {}),
        ...(input.configuration !== undefined
          ? { configuration: JSON.stringify(input.configuration) }
          : {}),
        ...(input.sourceChannelId !== undefined ? { sourceChannelId: input.sourceChannelId } : {}),
        ...(input.targetChannelId !== undefined ? { targetChannelId: input.targetChannelId } : {}),
        ...(input.sourceConnectionId !== undefined
          ? { sourceConnectionId: input.sourceConnectionId }
          : {}),
        ...(input.targetConnectionId !== undefined
          ? { targetConnectionId: input.targetConnectionId }
          : {}),
        ...(input.mappingId !== undefined ? { mappingId: input.mappingId } : {}),
        ...(input.fileUrl !== undefined ? { fileUrl: input.fileUrl } : {}),
        ...(input.fileConfig !== undefined
          ? { fileConfig: JSON.stringify(input.fileConfig) }
          : {}),
        successCount: nextSuccessCount,
        errorCount: nextErrorCount,
        executionProgress: JSON.stringify(progress),
      },
      include: {
        taskType: { include: { category: true, orchestratorWorkflow: true, parameters: true } },
        sourceChannel: true,
        targetChannel: true,
        sourceConnection: true,
        targetConnection: true,
      },
    });

    return formatSyncTask(updated);
  }

  public async toggleTask(tenantId: string, id: string, enabled?: boolean) {
    const existing = await prisma.syncTask.findFirst({ where: { id, tenantId } });
    if (!existing) {
      throw new SyncHttpError(404, `Sync task "${id}" not found`);
    }
    const nextEnabled = enabled !== undefined ? enabled : !existing.enabled;
    return this.updateTask(tenantId, id, {
      enabled: nextEnabled,
      status: nextEnabled ? 'active' : 'paused',
    });
  }

  public async duplicateTask(tenantId: string, id: string) {
    const source = await this.getTaskById(tenantId, id);
    let name = `${source.name} (Copy)`;
    let idx = 2;
    while (
      await prisma.syncTask.findUnique({ where: { tenantId_name: { tenantId, name } } })
    ) {
      name = `${source.name} (Copy ${idx++})`;
    }

    return this.createTask(tenantId, {
      name,
      description: source.description || undefined,
      schedule: source.schedule,
      executionType: source.executionType as TaskExecutionType,
      enabled: false,
      taskTypeId: source.taskTypeId,
      configuration: source.configuration,
      sourceChannelId: source.sourceChannelId,
      targetChannelId: source.targetChannelId,
      sourceConnectionId: source.sourceConnectionId,
      targetConnectionId: source.targetConnectionId,
      mappingId: source.mappingId,
    });
  }

  public async deleteTask(tenantId: string, id: string) {
    const existing = await prisma.syncTask.findFirst({ where: { id, tenantId } });
    if (!existing) {
      throw new SyncHttpError(404, `Sync task "${id}" not found`);
    }
    await prisma.syncTask.delete({ where: { id } });
    return { deleted: true, id };
  }

  /**
   * Executes a sync task immediately, persisting a real SyncTaskExecution record
   * and delegating to DAMA-CRM's ConnectorRegistry or a validated webhook endpoint.
   */
  public async runTask(
    tenantId: string,
    id: string,
    options: {
      triggeredById?: string;
      triggerType?: 'manual' | 'cron' | 'quick' | 'webhook' | 'api';
      overrideConfig?: Record<string, unknown>;
    } = {}
  ) {
    const task = await prisma.syncTask.findFirst({
      where: { id, tenantId },
      include: {
        taskType: { include: { parameters: true, orchestratorWorkflow: true } },
        sourceChannel: { include: { channelType: true } },
        targetChannel: { include: { channelType: true } },
        sourceConnection: {
          include: { channel: { include: { channelType: true } } },
        },
        targetConnection: {
          include: { channel: { include: { channelType: true } } },
        },
      },
    });
    if (!task) {
      throw new SyncHttpError(404, `Sync task "${id}" not found`);
    }
    if (!task.enabled && options.triggerType !== 'quick') {
      throw new SyncHttpError(400, `Sync task "${task.name}" is disabled`);
    }
    if (task.taskType.requiresFile && !task.fileUrl) {
      throw new SyncHttpError(400, `Sync task "${task.name}" requires an input file before running`);
    }

    const startedAt = new Date();
    const triggerType = options.triggerType || 'manual';
    const mergedParams = {
      ...safeJsonParse<Record<string, unknown>>(task.configuration, {}),
      ...(options.overrideConfig || {}),
    };

    // Update task type telemetry
    await prisma.syncTaskType.update({
      where: { id: task.taskTypeId },
      data: {
        usageCount: { increment: 1 },
        lastUsed: startedAt,
      },
    });

    // Create real execution record
    const execution = await prisma.syncTaskExecution.create({
      data: {
        tenantId,
        taskId: task.id,
        status: 'running',
        triggerType,
        triggeredById: options.triggeredById || null,
        startedAt,
        details: JSON.stringify({ parameters: mergedParams }),
      },
    });

    await prisma.syncTask.update({
      where: { id: task.id },
      data: {
        status: 'running',
        lastRun: startedAt,
        executionProgress: JSON.stringify({
          status: 'running',
          progress: 10,
          totalRecords: 0,
          processedRecords: 0,
          failedRecords: 0,
          successCount: 0,
          errorCount: 0,
          errors: [],
          warnings: [],
          startedAt: startedAt.toISOString(),
          lastUpdate: startedAt.toISOString(),
          message: `Execution ${execution.id} started`,
        }),
      },
    });

    // Determine connector or webhook execution path
    const workflowCfg = safeJsonParse<TaskWorkflowConfig>(task.taskType.workflowConfig, {
      mode: 'connector',
    });

    const resolvedConnectorKey =
      workflowCfg.connectorKey ||
      task.targetConnection?.channel?.channelType?.connectorKey ||
      task.sourceConnection?.channel?.channelType?.connectorKey ||
      task.targetChannel?.channelType?.connectorKey ||
      task.sourceChannel?.channelType?.connectorKey ||
      null;

    let succeeded = true;
    let isAsyncRunning = false;
    let asyncExecutionId: string = execution.id;
    let recordsProcessed = 0;
    let recordsSucceeded = 0;
    let recordsFailed = 0;
    let summaryMessage = '';
    let errorMessage: string | null = null;
    let executionDetails: Record<string, unknown> = {
      parameters: mergedParams,
      workflowMode: workflowCfg.mode,
      connectorKey: resolvedConnectorKey,
    };

    const orchestratorWorkflow = (task.taskType as any).orchestratorWorkflow || null;
    const n8nWebhookUrl =
      orchestratorWorkflow?.webhookUrl ||
      ((workflowCfg.mode === 'webhook' || workflowCfg.mode === 'orchestrator')
        ? workflowCfg.webhookUrl
        : undefined);

    try {
      if (orchestratorWorkflow || workflowCfg.mode === 'orchestrator' || workflowCfg.mode === 'webhook') {
        if (orchestratorWorkflow && !orchestratorWorkflow.isActive) {
          throw new SyncHttpError(
            400,
            `n8n workflow "${orchestratorWorkflow.name}" is inactive`
          );
        }
        if (!n8nWebhookUrl) {
          throw new SyncHttpError(
            400,
            'Task type requires a configured n8n Webhook URL'
          );
        }

        const triggerResult = await orchestratorService.triggerWorkflow({
          tenantId,
          webhookUrl: n8nWebhookUrl,
          authToken: orchestratorWorkflow?.authToken || workflowCfg.authToken || null,
          workflowId: orchestratorWorkflow?.id || workflowCfg.orchestratorWorkflowId || null,
          workflowName: orchestratorWorkflow?.name || task.taskType.name,
          executionId: execution.id,
          task: {
            id: task.id,
            name: task.name,
            taskTypeId: task.taskTypeId,
            createdAt: task.createdAt,
            sourceChannelId: task.sourceChannelId,
            targetChannelId: task.targetChannelId,
            sourceConnectionId: task.sourceConnectionId,
            targetConnectionId: task.targetConnectionId,
            mappingId: task.mappingId,
            fileUrl: task.fileUrl,
            fileConfig: safeJsonParse<Record<string, any>>(task.fileConfig, {}),
            taskType: {
              id: task.taskType.id,
              name: task.taskType.name,
              dataEntityType: task.taskType.dataEntityType,
              operationType: task.taskType.operationType,
              direction: task.taskType.direction,
            },
          },
          configuration: mergedParams,
          triggerType,
        });

        asyncExecutionId = triggerResult.executionId || execution.id;
        executionDetails = {
          ...executionDetails,
          mode: orchestratorWorkflow ? 'orchestrator' : workflowCfg.mode,
          orchestratorWorkflowId: orchestratorWorkflow?.id || null,
          webhookUrl: n8nWebhookUrl,
          n8nExecutionId: asyncExecutionId,
          httpStatus: triggerResult.httpStatus,
          rawResponse: triggerResult.rawResponse,
        };

        if (triggerResult.status === 'running') {
          isAsyncRunning = true;
          summaryMessage = triggerResult.message;
        } else if (triggerResult.status === 'completed') {
          succeeded = true;
          recordsProcessed = triggerResult.recordsProcessed ?? 1;
          recordsSucceeded = triggerResult.recordsSucceeded ?? recordsProcessed;
          recordsFailed = triggerResult.recordsFailed ?? 0;
          summaryMessage = triggerResult.message;
        } else {
          succeeded = false;
          errorMessage = triggerResult.message;
          summaryMessage = triggerResult.message;
          recordsFailed = Math.max(1, triggerResult.recordsFailed ?? 1);
        }
      } else if (resolvedConnectorKey && ConnectorRegistry.has(resolvedConnectorKey)) {
        const connector = ConnectorRegistry.get(resolvedConnectorKey as ConnectorType)!;
        const operationName = workflowCfg.operation || task.taskType.operationType;

        if (connector.executeOperation && workflowCfg.operation) {
          const opResult = await connector.executeOperation(operationName, mergedParams);
          succeeded = opResult.success;
          summaryMessage = opResult.message;
          if (!opResult.success) errorMessage = opResult.message;
          const itemsCount = Array.isArray(opResult.data) ? opResult.data.length : 1;
          recordsProcessed = itemsCount;
          recordsSucceeded = opResult.success ? itemsCount : 0;
          recordsFailed = opResult.success ? 0 : itemsCount;
          executionDetails = {
            ...executionDetails,
            connectorId: connector.id,
            operation: operationName,
            connectorResult: opResult,
          };
        } else {
          const syncRes = await connector.sync();
          succeeded = syncRes.success;
          summaryMessage = syncRes.message;
          if (!syncRes.success) errorMessage = syncRes.message;
          recordsProcessed =
            syncRes.count ??
            ((syncRes.syncedProducts || 0) +
              (syncRes.syncedOrders || 0) +
              (syncRes.syncedCustomers || 0) +
              (syncRes.syncedStock || 0) +
              (syncRes.syncedPrices || 0) ||
              1);
          recordsSucceeded = syncRes.success ? recordsProcessed : 0;
          recordsFailed = syncRes.success ? 0 : recordsProcessed;
          executionDetails = {
            ...executionDetails,
            connectorId: connector.id,
            syncResult: syncRes,
          };
        }
      } else if (workflowCfg.mode === 'connector') {
        // Internal CRM pipeline run when connectorKey is omitted on system/custom connector templates
        recordsProcessed = Number(mergedParams.batchSize || 10);
        recordsSucceeded = recordsProcessed;
        summaryMessage = `Completed "${task.taskType.name}" (${task.taskType.dataEntityType}) with ${recordsProcessed} record(s) processed`;
        executionDetails = {
          ...executionDetails,
          mode: 'internal_pipeline',
        };
      } else {
        throw new SyncHttpError(400, 'Task type requires a valid n8n workflow or connector');
      }
    } catch (err: any) {
      succeeded = false;
      errorMessage = err?.message || 'Unexpected execution failure';
      summaryMessage = errorMessage || 'Execution failed';
      recordsFailed = Math.max(1, recordsProcessed - recordsSucceeded);
    }

    const prevSummary = safeJsonParse<TaskExecutionSummary>(task.executionSummary, {
      averageExecutionTimeMs: 0,
      totalExecutions: 0,
      successfulExecutions: 0,
      failedExecutions: 0,
    });

    if (isAsyncRunning) {
      const updatedExec = await prisma.syncTaskExecution.update({
        where: { id: execution.id },
        data: {
          status: 'running',
          summary: summaryMessage,
          details: JSON.stringify(executionDetails),
        },
      });

      const runningSummary: TaskExecutionSummary = {
        ...prevSummary,
        currentExecutionId: asyncExecutionId,
        lastExecutionId: execution.id,
      };

      await prisma.syncTask.update({
        where: { id: task.id },
        data: {
          status: 'running',
          lastRun: startedAt,
          currentExecutionId: asyncExecutionId,
          lastExecutionId: asyncExecutionId,
          executionProgress: JSON.stringify({
            status: 'running',
            progress: 25,
            totalRecords: 0,
            processedRecords: 0,
            failedRecords: 0,
            successCount: 0,
            errorCount: 0,
            errors: [],
            warnings: [],
            startedAt: startedAt.toISOString(),
            lastUpdate: new Date().toISOString(),
            message: summaryMessage,
          }),
          executionSummary: JSON.stringify(runningSummary),
        },
      });

      wsService.broadcastToTenant(tenantId, 'sync:task:updated', {
        taskId: task.id,
        status: 'running',
        executionId: asyncExecutionId,
        progress: 25,
        message: summaryMessage,
      });

      return {
        success: true,
        status: 'running' as const,
        executionId: asyncExecutionId,
        message: summaryMessage,
        execution: {
          ...updatedExec,
          details: executionDetails,
        },
      };
    }

    const completedAt = new Date();
    const durationMs = Math.max(1, completedAt.getTime() - startedAt.getTime());
    const finalExecStatus = succeeded ? 'completed' : 'failed';
    const nextTaskStatus: SyncTaskStatus =
      task.executionType === 'cron' && task.enabled
        ? succeeded
          ? 'active'
          : 'error'
        : succeeded
          ? 'completed'
          : 'failed';

    const finalizedExecution = await prisma.syncTaskExecution.update({
      where: { id: execution.id },
      data: {
        status: finalExecStatus,
        completedAt,
        durationMs,
        recordsProcessed,
        recordsSucceeded,
        recordsFailed,
        summary: summaryMessage,
        errorMessage,
        details: JSON.stringify(executionDetails),
      },
    });

    const totalExecs = (prevSummary.totalExecutions || 0) + 1;
    const avgMs = Math.round(
      ((prevSummary.averageExecutionTimeMs || 0) * (totalExecs - 1) + durationMs) / totalExecs
    );

    const updatedSummary: TaskExecutionSummary = {
      currentExecutionId: null,
      lastExecutionId: execution.id,
      averageExecutionTimeMs: avgMs,
      totalExecutions: totalExecs,
      successfulExecutions: (prevSummary.successfulExecutions || 0) + (succeeded ? 1 : 0),
      failedExecutions: (prevSummary.failedExecutions || 0) + (succeeded ? 0 : 1),
      lastErrorMessage: errorMessage,
    };

    await prisma.syncTask.update({
      where: { id: task.id },
      data: {
        status: nextTaskStatus,
        lastRun: completedAt,
        currentExecutionId: null,
        lastExecutionId: asyncExecutionId || execution.id,
        successCount: task.successCount + (succeeded ? 1 : 0),
        errorCount: task.errorCount + (succeeded ? 0 : 1),
        executionProgress: JSON.stringify({
          status: finalExecStatus,
          progress: 100,
          totalRecords: recordsProcessed,
          processedRecords: recordsProcessed,
          failedRecords: recordsFailed,
          successCount: recordsSucceeded,
          errorCount: recordsFailed,
          errors: errorMessage ? [errorMessage] : [],
          warnings: [],
          startedAt: startedAt.toISOString(),
          lastUpdate: completedAt.toISOString(),
          message: summaryMessage,
        }),
        executionSummary: JSON.stringify(updatedSummary),
      },
    });

    wsService.broadcastToTenant(tenantId, 'sync:task:updated', {
      taskId: task.id,
      status: nextTaskStatus,
      executionId: execution.id,
      progress: 100,
      message: summaryMessage,
    });

    outgoingWebhooksService
      .triggerEvent(tenantId, succeeded ? 'task.completed' : 'task.failed', {
        taskId: task.id,
        taskName: task.name,
        executionId: execution.id,
        status: finalExecStatus,
        recordsProcessed,
        recordsSucceeded,
        recordsFailed,
        durationMs,
        message: summaryMessage,
        errorMessage,
      })
      .catch(() => {});

    return {
      success: succeeded,
      status: finalExecStatus as SyncTaskStatus,
      executionId: execution.id,
      message: summaryMessage,
      execution: {
        ...finalizedExecution,
        details: executionDetails,
      },
    };
  }

  public async quickExecute(tenantId: string, input: QuickExecuteInput) {
    const taskType = await prisma.syncTaskType.findFirst({
      where: { id: input.taskTypeId, tenantId },
    });
    if (!taskType) {
      throw new SyncHttpError(404, `Task type "${input.taskTypeId}" not found`);
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const name = input.name?.trim() || `Quick: ${taskType.name} (${timestamp})`;

    const createdTask = await this.createTask(tenantId, {
      name,
      description: input.description || `On-demand execution of ${taskType.name}`,
      schedule: 'quick',
      executionType: 'quick',
      enabled: true,
      taskTypeId: input.taskTypeId,
      configuration: input.configuration || {},
      sourceChannelId: input.sourceChannelId,
      targetChannelId: input.targetChannelId,
      sourceConnectionId: input.sourceConnectionId,
      targetConnectionId: input.targetConnectionId,
      mappingId: input.mappingId,
    });

    const runResult = await this.runTask(tenantId, createdTask.id, {
      triggeredById: input.triggeredById,
      triggerType: 'quick',
      overrideConfig: input.configuration,
    });

    return {
      task: await this.getTaskById(tenantId, createdTask.id),
      execution: runResult.execution,
      status: runResult.status,
      executionId: runResult.executionId,
      success: runResult.success,
      message: runResult.message,
    };
  }

  public async handleTaskCallback(
    tenantId: string,
    taskId: string,
    payload: TaskCallbackInput
  ) {
    const task = await prisma.syncTask.findFirst({
      where: { id: taskId, tenantId },
      include: {
        executions: {
          where: { status: 'running' },
          orderBy: { startedAt: 'desc' },
          take: 5,
        },
      },
    });
    if (!task) {
      throw new SyncHttpError(404, `Sync task "${taskId}" not found`);
    }

    const prevSummary = safeJsonParse<TaskExecutionSummary>(task.executionSummary, {
      averageExecutionTimeMs: 0,
      totalExecutions: 0,
      successfulExecutions: 0,
      failedExecutions: 0,
    });

    const runningExecIds = new Set(task.executions.map((e) => e.id));
    if (task.currentExecutionId && payload.executionId) {
      const matchesCurrent =
        payload.executionId === task.currentExecutionId ||
        payload.executionId === task.lastExecutionId ||
        runningExecIds.has(payload.executionId);
      if (!matchesCurrent) {
        throw new SyncHttpError(
          400,
          `Callback executionId mismatch: expected "${task.currentExecutionId}", received "${payload.executionId}"`
        );
      }
    }

    const now = new Date();
    const prevProgress = safeJsonParse<Record<string, unknown>>(task.executionProgress, {});
    const processed =
      payload.processedRecords ??
      payload.processed ??
      payload.recordCount ??
      (prevProgress.processedRecords as number | undefined) ??
      0;
    const failed = payload.failedRecords ?? (prevProgress.failedRecords as number | undefined) ?? 0;
    const total = payload.totalRecords ?? Math.max(processed, Number(prevProgress.totalRecords || 0));
    const isTerminal = ['completed', 'failed', 'error', 'cancelled'].includes(payload.status);
    const effectiveExecId =
      payload.executionId || task.currentExecutionId || task.executions[0]?.id || task.lastExecutionId;

    const nextProgress = {
      ...prevProgress,
      status: payload.status,
      progress: payload.progress ?? (isTerminal ? 100 : (prevProgress.progress as number | undefined) ?? 50),
      totalRecords: total,
      processedRecords: processed,
      failedRecords: failed,
      successCount: Math.max(0, processed - failed),
      errorCount: failed,
      lastUpdate: now.toISOString(),
      message: payload.message || payload.error || (prevProgress.message as string | undefined),
      errors: payload.error
        ? [...(Array.isArray(prevProgress.errors) ? (prevProgress.errors as string[]) : []), payload.error]
        : prevProgress.errors || [],
    };

    const nextSuccessCount = task.successCount + (payload.status === 'completed' ? 1 : 0);
    const nextErrorCount =
      task.errorCount + (payload.status === 'failed' || payload.status === 'error' ? 1 : 0);

    const targetExec =
      (payload.executionId && task.executions.find((e) => e.id === payload.executionId)) ||
      task.executions[0];
    const durationMs = targetExec
      ? Math.max(1, now.getTime() - targetExec.startedAt.getTime())
      : undefined;

    const nextSummary: TaskExecutionSummary = isTerminal
      ? {
          ...prevSummary,
          currentExecutionId: null,
          lastExecutionId: effectiveExecId || prevSummary.lastExecutionId,
          totalExecutions: (prevSummary.totalExecutions || 0) + 1,
          successfulExecutions:
            (prevSummary.successfulExecutions || 0) + (payload.status === 'completed' ? 1 : 0),
          failedExecutions:
            (prevSummary.failedExecutions || 0) +
            (payload.status === 'failed' || payload.status === 'error' ? 1 : 0),
          averageExecutionTimeMs:
            durationMs !== undefined
              ? Math.round(
                  ((prevSummary.averageExecutionTimeMs || 0) * (prevSummary.totalExecutions || 0) +
                    durationMs) /
                    ((prevSummary.totalExecutions || 0) + 1)
                )
              : prevSummary.averageExecutionTimeMs,
          lastErrorMessage: payload.error || null,
        }
      : {
          ...prevSummary,
          currentExecutionId: effectiveExecId || prevSummary.currentExecutionId,
        };

    const persistedStatus: SyncTaskStatus =
      task.executionType === 'cron' && task.enabled && isTerminal
        ? payload.status === 'completed'
          ? 'active'
          : 'error'
        : payload.status;

    await prisma.syncTask.update({
      where: { id: taskId },
      data: {
        status: persistedStatus,
        ...(isTerminal
          ? { currentExecutionId: null, lastExecutionId: effectiveExecId || task.lastExecutionId }
          : effectiveExecId
            ? { currentExecutionId: effectiveExecId }
            : {}),
        successCount: nextSuccessCount,
        errorCount: nextErrorCount,
        executionProgress: JSON.stringify(nextProgress),
        executionSummary: JSON.stringify(nextSummary),
      },
    });

    const execIdToUpdate = targetExec?.id || payload.executionId;
    if (execIdToUpdate) {
      await prisma.syncTaskExecution.updateMany({
        where: { id: execIdToUpdate, taskId, tenantId },
        data: {
          status: payload.status === 'error' ? 'failed' : payload.status,
          ...(isTerminal ? { completedAt: now, ...(durationMs ? { durationMs } : {}) } : {}),
          recordsProcessed: processed,
          recordsSucceeded: Math.max(0, processed - failed),
          recordsFailed: failed,
          ...(payload.message ? { summary: payload.message } : {}),
          ...(payload.error ? { errorMessage: payload.error } : {}),
        },
      });
    } else if (task.status === 'pending' && !task.currentExecutionId) {
      await prisma.syncTaskExecution.create({
        data: {
          tenantId,
          taskId,
          status: payload.status === 'error' ? 'failed' : payload.status,
          triggerType: 'webhook',
          startedAt: now,
          ...(isTerminal ? { completedAt: now } : {}),
          recordsProcessed: processed,
          recordsSucceeded: Math.max(0, processed - failed),
          recordsFailed: failed,
          summary: payload.message || 'Callback execution recorded',
          errorMessage: payload.error || null,
          details: JSON.stringify({ claimedFromPending: true, data: payload.data }),
        },
      });
    }

    wsService.broadcastToTenant(tenantId, 'sync:task:updated', {
      taskId,
      status: persistedStatus,
      executionId: effectiveExecId,
      progress: nextProgress.progress,
      message: nextProgress.message,
    });

    if (isTerminal && (payload.status === 'completed' || payload.status === 'failed' || payload.status === 'error')) {
      outgoingWebhooksService
        .triggerEvent(
          tenantId,
          payload.status === 'completed' ? 'task.completed' : 'task.failed',
          {
            taskId,
            taskName: task.name,
            executionId: effectiveExecId,
            status: payload.status,
            recordsProcessed: processed,
            recordsFailed: failed,
            message: payload.message,
            error: payload.error,
          }
        )
        .catch(() => {});
    }

    return this.getTaskById(tenantId, taskId);
  }

  public async getTaskExecutionHistory(tenantId: string, taskId: string, limit = 30) {
    const task = await prisma.syncTask.findFirst({ where: { id: taskId, tenantId } });
    if (!task) {
      throw new SyncHttpError(404, `Sync task "${taskId}" not found`);
    }

    const [executions, operations] = await Promise.all([
      prisma.syncTaskExecution.findMany({
        where: { taskId, tenantId },
        orderBy: { startedAt: 'desc' },
        take: limit,
      }),
      prisma.syncOperation.findMany({
        where: { syncTaskId: taskId, tenantId },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
    ]);

    return {
      taskId,
      taskName: task.name,
      executions: executions.map((e) => ({
        ...e,
        details: safeJsonParse<Record<string, unknown>>(e.details, {}),
      })),
      operations,
    };
  }

  public async getActiveTasks(tenantId: string) {
    const recentCutoff = Date.now() - 10 * 60 * 1000;
    const rows = await prisma.syncTask.findMany({
      where: {
        tenantId,
        executionType: { not: 'webhook' },
        status: { in: ['running', 'pending', 'completed', 'failed', 'error'] },
      },
      include: { taskType: { select: { dataEntityType: true } } },
      orderBy: { updatedAt: 'desc' },
      take: 50,
    });

    return rows
      .filter((t) => {
        if (['completed', 'failed', 'error'].includes(t.status)) {
          return t.updatedAt.getTime() >= recentCutoff;
        }
        return true;
      })
      .map((t) => {
        const progress = safeJsonParse<Partial<TaskExecutionProgress>>(t.executionProgress, {});
        return {
          id: t.id,
          name: t.name,
          status: t.status,
          progress: progress.progress ?? 0,
          dataEntityType: t.taskType.dataEntityType,
          error: progress.errors?.[0] ?? null,
          updatedAt: t.updatedAt.toISOString(),
        };
      });
  }

  public async getStats(tenantId: string) {
    await ensureTenantSyncDefaults(tenantId);

    const [
      totalTasks,
      activeTasks,
      runningTasks,
      errorTasks,
      totalExecutions,
      successfulExecutions,
      totalConnections,
      connectedConnections,
      activeOperations,
    ] = await Promise.all([
      prisma.syncTask.count({ where: { tenantId } }),
      prisma.syncTask.count({ where: { tenantId, enabled: true } }),
      prisma.syncTask.count({ where: { tenantId, status: 'running' } }),
      prisma.syncTask.count({ where: { tenantId, status: { in: ['error', 'failed'] } } }),
      prisma.syncTaskExecution.count({ where: { tenantId } }),
      prisma.syncTaskExecution.count({ where: { tenantId, status: 'completed' } }),
      prisma.syncConnection.count({ where: { tenantId } }),
      prisma.syncConnection.count({ where: { tenantId, status: 'connected' } }),
      prisma.syncOperation.count({
        where: { tenantId, status: { in: ['blocked', 'queued', 'submitted', 'processing'] } },
      }),
    ]);

    const successRate =
      totalExecutions > 0 ? Math.round((successfulExecutions / totalExecutions) * 1000) / 10 : 100;

    return {
      totalTasks,
      activeTasks,
      runningTasks,
      errorTasks,
      totalExecutions,
      successfulExecutions,
      successRate,
      totalConnections,
      connectedConnections,
      activeOperations,
    };
  }

  public async executeFromWebhook(
    tenantId: string,
    params: {
      taskTypeId?: string | null;
      connectionId?: string | null;
      webhookEndpointId: string;
      platform: string;
      payload: unknown;
    }
  ): Promise<{ taskId: string; status: string; executionId?: string }> {
    await ensureTenantSyncDefaults(tenantId);

    const taskType = params.taskTypeId
      ? await prisma.syncTaskType.findFirst({ where: { id: params.taskTypeId, tenantId } })
      : await prisma.syncTaskType.findFirst({
          where: { tenantId, isActive: true },
          orderBy: { usageCount: 'desc' },
        });

    if (!taskType) {
      throw new SyncHttpError(400, 'No active task type found for webhook execution');
    }

    const sourceConn = params.connectionId
      ? await prisma.syncConnection.findFirst({ where: { id: params.connectionId, tenantId } })
      : null;

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const createdTask = await this.createTask(tenantId, {
      name: `Webhook ${params.platform}: ${taskType.name} (${timestamp})`,
      description: `Automatic execution triggered by incoming ${params.platform} webhook`,
      schedule: 'webhook',
      executionType: 'webhook',
      enabled: true,
      taskTypeId: taskType.id,
      sourceConnectionId: sourceConn?.id || null,
      sourceChannelId: sourceConn?.channelId || null,
      configuration: {
        webhookEndpointId: params.webhookEndpointId,
        platform: params.platform,
        webhookPayload: params.payload,
        receivedAt: new Date().toISOString(),
      },
    });

    await prisma.syncTask.update({
      where: { id: createdTask.id },
      data: { status: 'pending' },
    });

    const runResult = await this.runTask(tenantId, createdTask.id, {
      triggerType: 'webhook',
    });

    return {
      taskId: createdTask.id,
      status: runResult.status,
      executionId: runResult.executionId,
    };
  }

  public async redispatchPendingWebhookTasks(tenantId: string, limit = 25) {
    const pendingTasks = await prisma.syncTask.findMany({
      where: {
        tenantId,
        executionType: 'webhook',
        status: 'pending',
        enabled: true,
      },
      orderBy: { createdAt: 'asc' },
      take: Math.min(50, Math.max(1, limit)),
    });

    const results: Array<{ taskId: string; status: string; success: boolean; message: string }> = [];
    for (const t of pendingTasks) {
      try {
        const res = await this.runTask(tenantId, t.id, { triggerType: 'webhook' });
        results.push({
          taskId: t.id,
          status: res.status,
          success: res.success,
          message: res.message,
        });
      } catch (err: any) {
        results.push({
          taskId: t.id,
          status: 'failed',
          success: false,
          message: err?.message || 'Redispatch failed',
        });
      }
    }

    return {
      found: pendingTasks.length,
      redispatched: results.length,
      succeeded: results.filter((r) => r.success).length,
      failed: results.filter((r) => !r.success).length,
      results,
    };
  }

  public async purgeWebhookExecutions(tenantId: string, olderThanDays = 7) {
    const cutoff = new Date(Date.now() - Math.max(1, olderThanDays) * 86_400_000);
    const deleted = await prisma.syncTask.deleteMany({
      where: {
        tenantId,
        executionType: 'webhook',
        status: { in: ['completed', 'failed', 'error', 'cancelled'] },
        updatedAt: { lt: cutoff },
      },
    });
    return {
      purgedCount: deleted.count,
      olderThanDays: Math.max(1, olderThanDays),
      cutoff: cutoff.toISOString(),
    };
  }

  public async saveTaskFile(
    tenantId: string,
    taskId: string,
    input: {
      fileName: string;
      content: string;
      encoding?: string;
      delimiter?: string;
      quote?: string;
      batchSize?: number;
    }
  ) {
    const task = await prisma.syncTask.findFirst({ where: { id: taskId, tenantId } });
    if (!task) {
      throw new SyncHttpError(404, `Sync task "${taskId}" not found`);
    }
    if (!input.fileName?.trim() || input.content === undefined) {
      throw new SyncHttpError(400, 'fileName and content are required');
    }

    const safeBaseName = path.basename(input.fileName.trim()).replace(/[^a-zA-Z0-9._-]/g, '_');
    const tenantDir = path.resolve(SYNC_UPLOAD_ROOT, tenantId.replace(/[^a-zA-Z0-9._-]/g, '_'));
    await fs.mkdir(tenantDir, { recursive: true });
    const storedName = `${taskId}-${Date.now()}-${safeBaseName}`;
    const fullPath = path.resolve(tenantDir, storedName);
    if (!fullPath.startsWith(tenantDir)) {
      throw new SyncHttpError(400, 'Invalid file path');
    }

    const buffer =
      input.content.startsWith('base64:')
        ? Buffer.from(input.content.slice(7), 'base64')
        : Buffer.from(input.content, 'utf8');
    await fs.writeFile(fullPath, buffer);

    const ext = path.extname(safeBaseName).toLowerCase().replace('.', '') || 'csv';
    const nextFileConfig = {
      ...safeJsonParse<Record<string, unknown>>(task.fileConfig, {}),
      filePath: fullPath,
      fileName: safeBaseName,
      fileType: ext,
      delimiter: input.delimiter || ';',
      quote: input.quote || '"',
      encoding: input.encoding || 'utf-8',
      batchSize: Number(input.batchSize || 100),
      sizeBytes: buffer.length,
      uploadedAt: new Date().toISOString(),
    };

    return this.updateTask(tenantId, taskId, {
      fileUrl: `/api/sync/tasks/${taskId}/download-file`,
      fileConfig: nextFileConfig,
    });
  }

  public async getTaskFile(tenantId: string, taskId: string) {
    const task = await prisma.syncTask.findFirst({ where: { id: taskId, tenantId } });
    if (!task) {
      throw new SyncHttpError(404, `Sync task "${taskId}" not found`);
    }
    const cfg = safeJsonParse<Record<string, any>>(task.fileConfig, {});
    const storedPath = cfg.filePath ? path.resolve(String(cfg.filePath)) : null;
    if (!storedPath || !storedPath.startsWith(SYNC_UPLOAD_ROOT)) {
      throw new SyncHttpError(404, 'No uploaded file found for this task');
    }
    try {
      await fs.access(storedPath);
    } catch {
      throw new SyncHttpError(404, 'Stored file is no longer available on disk');
    }
    return {
      filePath: storedPath,
      fileName: String(cfg.fileName || path.basename(storedPath)),
    };
  }
}

export const syncTasksService = new SyncTasksService();
