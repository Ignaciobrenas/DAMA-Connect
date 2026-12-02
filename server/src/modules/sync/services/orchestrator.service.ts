import { prisma } from '../../../prisma';
import { SecretCipher } from '../crypto/secret-cipher';
import { safeJsonParse, SyncHttpError } from '../types/sync.types';
import { assertSafeOutboundUrl } from '../validators/ssrf-guard';
import { fetchWithSslOption } from './connection-probers.util';

export interface OrchestratorSettings {
  baseUrl: string;
  apiKey?: string;
  hasApiKey: boolean;
  tlsInsecure: boolean;
  callbackBaseUrl: string;
}

export interface OrchestratorWorkflowInput {
  name: string;
  url: string;
  webhookUrl?: string | null;
  authToken?: string | null;
  version?: string | null;
  description?: string | null;
  tags?: string[];
  isActive?: boolean;
}

export interface WorkflowPayload {
  executionId: string;
  taskId: string;
  taskName: string;
  taskTypeId: string;
  taskTypeName: string;
  configuration: Record<string, unknown>;
  fileConfig?: {
    filePath?: string;
    fileUrl?: string;
    fileType?: string;
    delimiter?: string;
    quote?: string;
    encoding?: string;
    batchSize?: number;
  };
  sourceChannelId?: string | null;
  targetChannelId?: string | null;
  sourceConnectionId?: string | null;
  targetConnectionId?: string | null;
  mappingId?: string | null;
  callbackUrl: string;
  operationCallbackUrl: string;
  connectionsBaseUrl: string;
  metadata: {
    createdAt: string;
    tenantId: string;
    triggerType: string;
    dataEntityType?: string;
    operationType?: string;
    direction?: string;
  };
}

export interface WorkflowTriggerResult {
  executionId: string;
  status: 'running' | 'completed' | 'failed';
  message: string;
  httpStatus: number;
  recordsProcessed?: number;
  recordsSucceeded?: number;
  recordsFailed?: number;
  rawResponse?: unknown;
}

function formatWorkflow(row: any) {
  const hasToken = Boolean(row.authToken);
  return {
    ...row,
    authToken: hasToken ? '***' : null,
    hasAuthToken: hasToken,
    tags: safeJsonParse<string[]>(row.tags, []),
    taskTypeCount: row._count?.taskTypes ?? undefined,
  };
}

export class OrchestratorService {
  private readonly DEFAULT_TIMEOUT_MS = 30_000;

  private async resolveTenantRow(tenantId: string) {
    return prisma.tenant.findFirst({
      where: {
        OR: [{ id: tenantId }, { slug: tenantId }],
      },
    });
  }

  public async getSettings(tenantId: string): Promise<OrchestratorSettings> {
    const tenant = await this.resolveTenantRow(tenantId);
    const settingsObj = safeJsonParse<Record<string, any>>(tenant?.settings, {});
    const orch = settingsObj.orchestrator || {};
    const encryptedKey = orch.apiKey as string | undefined;
    const fallbackEnvKey = process.env.N8N_API_KEY || '';
    const hasOwnKey = Boolean(encryptedKey);

    return {
      baseUrl: String(orch.baseUrl || process.env.N8N_BASE_URL || '').trim(),
      apiKey: hasOwnKey ? '***' : undefined,
      hasApiKey: hasOwnKey || Boolean(fallbackEnvKey),
      tlsInsecure:
        orch.tlsInsecure !== undefined
          ? Boolean(orch.tlsInsecure)
          : process.env.ORCHESTRATOR_TLS_INSECURE === 'true',
      callbackBaseUrl: String(
        orch.callbackBaseUrl ||
          process.env.PUBLIC_API_URL ||
          `http://localhost:${process.env.PORT || 4000}`
      ).trim(),
    };
  }

  private async getDecryptedApiKey(tenantId: string): Promise<string> {
    const tenant = await this.resolveTenantRow(tenantId);
    const settingsObj = safeJsonParse<Record<string, any>>(tenant?.settings, {});
    const encryptedKey = settingsObj.orchestrator?.apiKey as string | undefined;
    if (encryptedKey) {
      return SecretCipher.decryptString(encryptedKey);
    }
    return process.env.N8N_API_KEY || '';
  }

  public async updateSettings(
    tenantId: string,
    patch: {
      baseUrl?: string;
      apiKey?: string;
      tlsInsecure?: boolean;
      callbackBaseUrl?: string;
    }
  ): Promise<OrchestratorSettings> {
    if (patch.baseUrl && patch.baseUrl.trim()) {
      assertSafeOutboundUrl(patch.baseUrl.trim());
    }
    if (patch.callbackBaseUrl && patch.callbackBaseUrl.trim()) {
      assertSafeOutboundUrl(patch.callbackBaseUrl.trim());
    }

    const tenant = await this.resolveTenantRow(tenantId);
    const currentSettings = safeJsonParse<Record<string, any>>(tenant?.settings, {});
    const currentOrch = currentSettings.orchestrator || {};

    let nextApiKey = currentOrch.apiKey;
    if (patch.apiKey !== undefined) {
      if (patch.apiKey === '' || patch.apiKey === null) {
        nextApiKey = undefined;
      } else if (patch.apiKey !== '***') {
        nextApiKey = SecretCipher.encryptString(patch.apiKey);
      }
    }

    const nextOrch = {
      ...currentOrch,
      ...(patch.baseUrl !== undefined ? { baseUrl: patch.baseUrl.trim().replace(/\/$/, '') } : {}),
      ...(patch.tlsInsecure !== undefined ? { tlsInsecure: Boolean(patch.tlsInsecure) } : {}),
      ...(patch.callbackBaseUrl !== undefined
        ? { callbackBaseUrl: patch.callbackBaseUrl.trim().replace(/\/$/, '') }
        : {}),
      ...(nextApiKey ? { apiKey: nextApiKey } : {}),
    };
    if (patch.apiKey === '') delete nextOrch.apiKey;

    if (tenant) {
      await prisma.tenant.update({
        where: { id: tenant.id },
        data: { settings: JSON.stringify({ ...currentSettings, orchestrator: nextOrch }) },
      });
    } else {
      await prisma.tenant.create({
        data: {
          id: tenantId,
          slug: tenantId,
          name: tenantId,
          settings: JSON.stringify({ orchestrator: nextOrch }),
        },
      });
    }

    return this.getSettings(tenantId);
  }

  public async testOrchestratorInstance(
    tenantId: string,
    override?: { baseUrl?: string; apiKey?: string; tlsInsecure?: boolean }
  ): Promise<{ success: boolean; latencyMs: number; message: string; workflowsCount?: number }> {
    const saved = await this.getSettings(tenantId);
    const baseUrl = String(override?.baseUrl ?? saved.baseUrl ?? '').trim().replace(/\/$/, '');
    if (!baseUrl) {
      return {
        success: false,
        latencyMs: 0,
        message: 'Missing n8n instance base URL (e.g. https://n8n.example.com).',
      };
    }

    const apiKey =
      override?.apiKey && override.apiKey !== '***'
        ? override.apiKey
        : await this.getDecryptedApiKey(tenantId);
    const tlsInsecure = override?.tlsInsecure ?? saved.tlsInsecure;

    assertSafeOutboundUrl(baseUrl);
    const start = Date.now();

    try {
      if (apiKey) {
        const res = await fetchWithSslOption(
          `${baseUrl}/api/v1/workflows?limit=5`,
          {
            method: 'GET',
            headers: { 'X-N8N-API-KEY': apiKey, Accept: 'application/json' },
            timeout: 8000,
          },
          tlsInsecure
        );
        const latencyMs = Date.now() - start;
        if (!res.ok) {
          return {
            success: false,
            latencyMs,
            message: `n8n API rejected the API key or returned HTTP ${res.status} at ${baseUrl}/api/v1/workflows`,
          };
        }
        const json = await res.json().catch(() => ({}));
        const workflows = Array.isArray(json?.data) ? json.data : [];
        return {
          success: true,
          latencyMs,
          workflowsCount: workflows.length,
          message: `n8n instance verified live (${workflows.length} workflow(s) queried via API v1)`,
        };
      }

      const healthRes = await fetchWithSslOption(
        `${baseUrl}/healthz`,
        { method: 'GET', timeout: 8000 },
        tlsInsecure
      );
      const latencyMs = Date.now() - start;
      if (!healthRes.ok) {
        return {
          success: false,
          latencyMs,
          message: `n8n healthz at ${baseUrl}/healthz returned HTTP ${healthRes.status}`,
        };
      }
      return {
        success: true,
        latencyMs,
        message: `n8n instance reachable and healthy (HTTP ${healthRes.status})`,
      };
    } catch (err: any) {
      return {
        success: false,
        latencyMs: Date.now() - start,
        message: err?.message || `Unable to connect to n8n at ${baseUrl}`,
      };
    }
  }

  public async discoverN8nWorkflows(tenantId: string): Promise<
    Array<{
      externalId: string;
      name: string;
      active: boolean;
      webhookPaths: string[];
      editorUrl: string;
      webhookUrl: string | null;
    }>
  > {
    const saved = await this.getSettings(tenantId);
    if (!saved.baseUrl) {
      throw new SyncHttpError(400, 'Configure the n8n base URL before discovering workflows');
    }
    const apiKey = await this.getDecryptedApiKey(tenantId);
    if (!apiKey) {
      throw new SyncHttpError(400, 'Configure the n8n API key (X-N8N-API-KEY) to list workflows');
    }

    const baseUrl = saved.baseUrl.replace(/\/$/, '');
    const res = await fetchWithSslOption(
      `${baseUrl}/api/v1/workflows?limit=100`,
      {
        method: 'GET',
        headers: { 'X-N8N-API-KEY': apiKey, Accept: 'application/json' },
        timeout: 10000,
      },
      saved.tlsInsecure
    );

    if (!res.ok) {
      throw new SyncHttpError(res.status, `n8n API returned HTTP ${res.status} while listing workflows`);
    }

    const payload = await res.json();
    const list = Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : [];

    return list.map((wf: any) => {
      const nodes = Array.isArray(wf.nodes) ? wf.nodes : [];
      const webhookPaths = nodes
        .filter((n: any) => String(n.type || '').toLowerCase().includes('webhook') && n.parameters?.path)
        .map((n: any) => String(n.parameters.path).replace(/^\/+/, ''));

      return {
        externalId: String(wf.id),
        name: String(wf.name || `Workflow ${wf.id}`),
        active: Boolean(wf.active),
        webhookPaths,
        editorUrl: `${baseUrl}/workflow/${wf.id}`,
        webhookUrl: webhookPaths[0] ? `${baseUrl}/webhook/${webhookPaths[0]}` : null,
      };
    });
  }

  // ---------------------------------------------------------------------------
  // OrchestratorWorkflow CRUD + Probe
  // ---------------------------------------------------------------------------

  public async listWorkflows(tenantId: string) {
    const rows = await prisma.orchestratorWorkflow.findMany({
      where: { tenantId },
      include: { _count: { select: { taskTypes: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(formatWorkflow);
  }

  public async getWorkflowById(tenantId: string, id: string) {
    const row = await prisma.orchestratorWorkflow.findFirst({
      where: { id, tenantId },
      include: { _count: { select: { taskTypes: true } } },
    });
    if (!row) {
      throw new SyncHttpError(404, `Orchestrator workflow "${id}" not found`);
    }
    return formatWorkflow(row);
  }

  public async createWorkflow(tenantId: string, input: OrchestratorWorkflowInput) {
    if (!input.name?.trim() || !input.url?.trim()) {
      throw new SyncHttpError(400, 'Workflow name and URL are required');
    }
    assertSafeOutboundUrl(input.url.trim());
    if (input.webhookUrl?.trim()) assertSafeOutboundUrl(input.webhookUrl.trim());

    const duplicate = await prisma.orchestratorWorkflow.findUnique({
      where: { tenantId_name: { tenantId, name: input.name.trim() } },
    });
    if (duplicate) {
      throw new SyncHttpError(409, `Workflow "${input.name.trim()}" already exists`);
    }

    const encryptedToken =
      input.authToken && input.authToken.trim() && input.authToken !== '***'
        ? SecretCipher.encryptString(input.authToken.trim())
        : null;

    const created = await prisma.orchestratorWorkflow.create({
      data: {
        tenantId,
        name: input.name.trim(),
        url: input.url.trim(),
        webhookUrl: input.webhookUrl?.trim() || null,
        authToken: encryptedToken,
        version: input.version?.trim() || '1.0.0',
        description: input.description?.trim() || null,
        tags: JSON.stringify(input.tags || []),
        isActive: input.isActive ?? true,
        lastModified: new Date(),
      },
      include: { _count: { select: { taskTypes: true } } },
    });
    return formatWorkflow(created);
  }

  public async updateWorkflow(
    tenantId: string,
    id: string,
    input: Partial<OrchestratorWorkflowInput>
  ) {
    const existing = await prisma.orchestratorWorkflow.findFirst({ where: { id, tenantId } });
    if (!existing) {
      throw new SyncHttpError(404, `Orchestrator workflow "${id}" not found`);
    }
    if (input.url?.trim()) assertSafeOutboundUrl(input.url.trim());
    if (input.webhookUrl?.trim()) assertSafeOutboundUrl(input.webhookUrl.trim());

    let nextToken = existing.authToken;
    if (input.authToken !== undefined) {
      if (input.authToken === '' || input.authToken === null) {
        nextToken = null;
      } else if (input.authToken !== '***') {
        nextToken = SecretCipher.encryptString(input.authToken.trim());
      }
    }

    const updated = await prisma.orchestratorWorkflow.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.url !== undefined ? { url: input.url.trim() } : {}),
        ...(input.webhookUrl !== undefined ? { webhookUrl: input.webhookUrl?.trim() || null } : {}),
        authToken: nextToken,
        ...(input.version !== undefined ? { version: input.version || '1.0.0' } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.tags !== undefined ? { tags: JSON.stringify(input.tags) } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        lastModified: new Date(),
      },
      include: { _count: { select: { taskTypes: true } } },
    });
    return formatWorkflow(updated);
  }

  public async deleteWorkflow(tenantId: string, id: string) {
    const existing = await prisma.orchestratorWorkflow.findFirst({ where: { id, tenantId } });
    if (!existing) {
      throw new SyncHttpError(404, `Orchestrator workflow "${id}" not found`);
    }
    await prisma.orchestratorWorkflow.delete({ where: { id } });
    return { deleted: true, id };
  }

  public async testWorkflow(tenantId: string, id: string) {
    const wf = await prisma.orchestratorWorkflow.findFirst({ where: { id, tenantId } });
    if (!wf) {
      throw new SyncHttpError(404, `Orchestrator workflow "${id}" not found`);
    }
    if (!wf.webhookUrl) {
      return {
        success: false,
        latencyMs: 0,
        message: 'Workflow does not have a Webhook URL configured to trigger from DAMA-Connect.',
      };
    }

    const settings = await this.getSettings(tenantId);
    const decryptedToken = wf.authToken ? SecretCipher.decryptString(wf.authToken) : null;
    const start = Date.now();

    try {
      const res = await fetchWithSslOption(
        wf.webhookUrl,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(decryptedToken ? { Authorization: `Bearer ${decryptedToken}` } : {}),
          },
          body: JSON.stringify({
            test: true,
            event: 'dama.workflow.ping',
            workflowId: wf.id,
            workflowName: wf.name,
            timestamp: new Date().toISOString(),
          }),
          timeout: 10000,
        },
        settings.tlsInsecure
      );
      const latencyMs = Date.now() - start;
      if (!res.ok) {
        return {
          success: false,
          latencyMs,
          message: `n8n webhook returned HTTP ${res.status} at ${wf.webhookUrl}`,
        };
      }
      return {
        success: true,
        latencyMs,
        message: `n8n webhook "${wf.name}" responded HTTP ${res.status} live`,
      };
    } catch (err: any) {
      return {
        success: false,
        latencyMs: Date.now() - start,
        message: err?.message || `Unable to reach ${wf.webhookUrl}`,
      };
    }
  }

  /**
   * Triggers a real n8n workflow with exact Stoam Connect payload + tenant TLS settings.
   */
  public async triggerWorkflow(params: {
    tenantId: string;
    webhookUrl: string;
    authToken?: string | null;
    workflowId?: string | null;
    workflowName?: string;
    executionId: string;
    task: {
      id: string;
      name: string;
      taskTypeId: string;
      createdAt: Date;
      sourceChannelId?: string | null;
      targetChannelId?: string | null;
      sourceConnectionId?: string | null;
      targetConnectionId?: string | null;
      mappingId?: string | null;
      fileUrl?: string | null;
      fileConfig?: Record<string, any>;
      taskType?: {
        id: string;
        name: string;
        dataEntityType?: string;
        operationType?: string;
        direction?: string;
      };
    };
    configuration: Record<string, unknown>;
    triggerType: string;
  }): Promise<WorkflowTriggerResult> {
    const {
      tenantId,
      webhookUrl,
      authToken,
      workflowId,
      executionId,
      task,
      configuration,
      triggerType,
    } = params;

    if (!webhookUrl?.trim()) {
      throw new SyncHttpError(400, 'Workflow has no Webhook URL configured');
    }

    assertSafeOutboundUrl(webhookUrl.trim());
    const settings = await this.getSettings(tenantId);
    const callbackBase = settings.callbackBaseUrl.replace(/\/$/, '');

    const decryptedToken =
      authToken && authToken.startsWith('gcmv1:')
        ? SecretCipher.decryptString(authToken)
        : authToken || undefined;

    const payload: WorkflowPayload = {
      executionId,
      taskId: task.id,
      taskName: task.name,
      taskTypeId: task.taskTypeId,
      taskTypeName: task.taskType?.name || '',
      configuration,
      sourceChannelId: task.sourceChannelId ?? undefined,
      targetChannelId: task.targetChannelId ?? undefined,
      sourceConnectionId: task.sourceConnectionId ?? undefined,
      targetConnectionId: task.targetConnectionId ?? undefined,
      mappingId: task.mappingId ?? undefined,
      callbackUrl: `${callbackBase}/api/sync/tasks/${task.id}/callback`,
      operationCallbackUrl: `${callbackBase}/api/sync/operations`,
      connectionsBaseUrl: `${callbackBase}/api/sync/connections`,
      metadata: {
        createdAt: task.createdAt.toISOString(),
        tenantId,
        triggerType,
        dataEntityType: task.taskType?.dataEntityType,
        operationType: task.taskType?.operationType,
        direction: task.taskType?.direction,
      },
    };

    if (task.fileUrl || (task.fileConfig && Object.keys(task.fileConfig).length > 0)) {
      payload.fileConfig = {
        filePath: task.fileConfig?.filePath,
        fileUrl: task.fileUrl || undefined,
        fileType: task.fileConfig?.fileType,
        delimiter: task.fileConfig?.delimiter || ';',
        quote: task.fileConfig?.quote || '"',
        encoding: task.fileConfig?.encoding || 'utf-8',
        batchSize: task.fileConfig?.batchSize || 100,
      };
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'User-Agent': 'DAMA-Connect-Orchestrator/2.0',
      ...(decryptedToken ? { Authorization: `Bearer ${decryptedToken}` } : {}),
    };

    let response;
    try {
      response = await fetchWithSslOption(
        webhookUrl.trim(),
        {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
          timeout: this.DEFAULT_TIMEOUT_MS,
        },
        settings.tlsInsecure
      );
    } catch (err: any) {
      const msg = String(err?.message || err);
      if (msg.includes('Timeout') || err?.name === 'AbortError' || err?.code === 'ECONNABORTED') {
        throw new SyncHttpError(
          504,
          `Timeout triggering n8n workflow (no response within ${this.DEFAULT_TIMEOUT_MS / 1000}s)`
        );
      }
      throw new SyncHttpError(
        502,
        `Failed to connect to n8n webhook (${webhookUrl}): ${msg}`
      );
    }

    const rawText = await response.text().catch(() => '');
    let parsedBody: any = {};
    if (rawText) {
      try {
        parsedBody = JSON.parse(rawText);
      } catch {
        parsedBody = { message: rawText };
      }
    }

    if (!response.ok) {
      throw new SyncHttpError(
        response.status,
        `n8n workflow returned HTTP ${response.status}: ${
          parsedBody?.message || rawText.slice(0, 200) || 'Orchestrator error'
        }`,
        { orchestratorError: parsedBody, webhookUrl }
      );
    }

    if (workflowId) {
      await prisma.orchestratorWorkflow
        .update({
          where: { id: workflowId },
          data: {
            lastTriggeredAt: new Date(),
            executionsCount: { increment: 1 },
          },
        })
        .catch(() => {});
    }

    const remoteExecutionId = String(
      parsedBody?.executionId || parsedBody?.data?.executionId || executionId
    );
    const remoteStatusRaw = String(parsedBody?.status || 'running').toLowerCase();
    const mappedStatus: 'running' | 'completed' | 'failed' =
      remoteStatusRaw === 'completed' || remoteStatusRaw === 'success'
        ? 'completed'
        : remoteStatusRaw === 'failed' || remoteStatusRaw === 'error'
          ? 'failed'
          : 'running';

    return {
      executionId: remoteExecutionId,
      status: mappedStatus,
      httpStatus: response.status,
      message:
        parsedBody?.message ||
        (mappedStatus === 'completed'
          ? `n8n workflow completed (HTTP ${response.status})`
          : `n8n workflow triggered successfully (Execution ID: ${remoteExecutionId})`),
      recordsProcessed:
        typeof parsedBody?.processedRecords === 'number'
          ? parsedBody.processedRecords
          : typeof parsedBody?.recordsProcessed === 'number'
            ? parsedBody.recordsProcessed
            : undefined,
      recordsSucceeded:
        typeof parsedBody?.successCount === 'number'
          ? parsedBody.successCount
          : typeof parsedBody?.recordsSucceeded === 'number'
            ? parsedBody.recordsSucceeded
            : undefined,
      recordsFailed:
        typeof parsedBody?.errorCount === 'number'
          ? parsedBody.errorCount
          : typeof parsedBody?.recordsFailed === 'number'
            ? parsedBody.recordsFailed
            : undefined,
      rawResponse: parsedBody,
    };
  }
}

export const orchestratorService = new OrchestratorService();
