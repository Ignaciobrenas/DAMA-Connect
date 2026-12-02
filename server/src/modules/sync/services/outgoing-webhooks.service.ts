import { createHmac } from 'crypto';
import { prisma } from '../../../prisma';
import { SecretCipher } from '../crypto/secret-cipher';
import { safeJsonParse, SyncHttpError } from '../types/sync.types';
import { assertSafeOutboundUrl } from '../validators/ssrf-guard';
import { fetchWithSslOption } from './connection-probers.util';

export interface OutgoingWebhookInput {
  name: string;
  url: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  headers?: Record<string, string>;
  payload?: Record<string, unknown>;
  isActive?: boolean;
  events?: string[];
  description?: string;
  secret?: string | null;
  timeoutSeconds?: number;
  retryAttempts?: number;
}

function formatOutgoingWebhook(row: any) {
  return {
    ...row,
    headers: safeJsonParse<Record<string, string>>(row.headers, {}),
    payload: safeJsonParse<Record<string, unknown>>(row.payload, {}),
    events: safeJsonParse<string[]>(row.events, []),
    secret: row.secret ? '***' : null,
    hasSecret: Boolean(row.secret),
  };
}

export class OutgoingWebhooksService {
  public async listWebhooks(tenantId: string) {
    const rows = await prisma.syncOutgoingWebhook.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(formatOutgoingWebhook);
  }

  public async createWebhook(tenantId: string, input: OutgoingWebhookInput) {
    if (!input.name?.trim() || !input.url?.trim()) {
      throw new SyncHttpError(400, 'El nombre y la URL del webhook saliente son obligatorios');
    }
    assertSafeOutboundUrl(input.url.trim());

    const duplicate = await prisma.syncOutgoingWebhook.findUnique({
      where: { tenantId_name: { tenantId, name: input.name.trim() } },
    });
    if (duplicate) {
      throw new SyncHttpError(409, `Outgoing webhook "${input.name.trim()}" already exists`);
    }

    const encryptedSecret =
      input.secret && input.secret.trim() && input.secret !== '***'
        ? SecretCipher.encryptString(input.secret.trim())
        : null;

    const created = await prisma.syncOutgoingWebhook.create({
      data: {
        tenantId,
        name: input.name.trim(),
        url: input.url.trim(),
        method: (input.method || 'POST').toUpperCase(),
        headers: JSON.stringify(input.headers || {}),
        payload: JSON.stringify(input.payload || {}),
        isActive: input.isActive ?? true,
        events: JSON.stringify(input.events || ['task.completed', 'task.failed']),
        description: input.description?.trim() || null,
        secret: encryptedSecret,
        timeoutSeconds: input.timeoutSeconds ?? 30,
        retryAttempts: input.retryAttempts ?? 3,
      },
    });
    return formatOutgoingWebhook(created);
  }

  public async updateWebhook(
    tenantId: string,
    id: string,
    input: Partial<OutgoingWebhookInput>
  ) {
    const existing = await prisma.syncOutgoingWebhook.findFirst({ where: { id, tenantId } });
    if (!existing) {
      throw new SyncHttpError(404, `Outgoing webhook "${id}" not found`);
    }
    if (input.url?.trim()) assertSafeOutboundUrl(input.url.trim());

    let nextSecret = existing.secret;
    if (input.secret !== undefined) {
      if (input.secret === '' || input.secret === null) {
        nextSecret = null;
      } else if (input.secret !== '***') {
        nextSecret = SecretCipher.encryptString(input.secret.trim());
      }
    }

    const updated = await prisma.syncOutgoingWebhook.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.url !== undefined ? { url: input.url.trim() } : {}),
        ...(input.method !== undefined ? { method: input.method.toUpperCase() } : {}),
        ...(input.headers !== undefined ? { headers: JSON.stringify(input.headers) } : {}),
        ...(input.payload !== undefined ? { payload: JSON.stringify(input.payload) } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.events !== undefined ? { events: JSON.stringify(input.events) } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.timeoutSeconds !== undefined ? { timeoutSeconds: input.timeoutSeconds } : {}),
        ...(input.retryAttempts !== undefined ? { retryAttempts: input.retryAttempts } : {}),
        secret: nextSecret,
      },
    });
    return formatOutgoingWebhook(updated);
  }

  public async deleteWebhook(tenantId: string, id: string) {
    const existing = await prisma.syncOutgoingWebhook.findFirst({ where: { id, tenantId } });
    if (!existing) {
      throw new SyncHttpError(404, `Outgoing webhook "${id}" not found`);
    }
    await prisma.syncOutgoingWebhook.delete({ where: { id } });
    return { deleted: true, id };
  }

  public async testWebhook(tenantId: string, id: string) {
    const row = await prisma.syncOutgoingWebhook.findFirst({ where: { id, tenantId } });
    if (!row) {
      throw new SyncHttpError(404, `Outgoing webhook "${id}" not found`);
    }
    return this.deliverSingle(row, 'webhook.test', {
      test: true,
      message: 'Live outgoing webhook test ping from DAMA-Connect',
    });
  }

  public async triggerEvent(
    tenantId: string,
    eventName: string,
    eventData: Record<string, unknown>
  ): Promise<{ triggered: number; succeeded: number; failed: number }> {
    const active = await prisma.syncOutgoingWebhook.findMany({
      where: { tenantId, isActive: true },
    });

    const subscribed = active.filter((row) => {
      const events = safeJsonParse<string[]>(row.events, []);
      return events.includes(eventName) || events.includes('*');
    });

    let succeeded = 0;
    let failed = 0;

    for (const wh of subscribed) {
      const res = await this.deliverSingle(wh, eventName, eventData);
      if (res.success) succeeded++;
      else failed++;
    }

    return { triggered: subscribed.length, succeeded, failed };
  }

  private async deliverSingle(
    row: any,
    eventName: string,
    data: Record<string, unknown>
  ): Promise<{ success: boolean; statusCode: number; latencyMs: number; message: string }> {
    const start = Date.now();
    const customHeaders = safeJsonParse<Record<string, string>>(row.headers, {});
    const defaultPayload = safeJsonParse<Record<string, unknown>>(row.payload, {});
    const bodyString = JSON.stringify({
      event: eventName,
      timestamp: new Date().toISOString(),
      ...defaultPayload,
      data,
    });

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...customHeaders,
    };
    if (row.secret) {
      const plainSecret = SecretCipher.decryptString(row.secret);
      const signature = createHmac('sha256', plainSecret).update(bodyString).digest('hex');
      headers['X-DAMA-Signature'] = `sha256=${signature}`;
    }

    try {
      const response = await fetchWithSslOption(row.url, {
        method: row.method || 'POST',
        headers,
        body: row.method === 'GET' ? undefined : bodyString,
        timeout: Math.max(1000, (row.timeoutSeconds || 30) * 1000),
      });
      const latencyMs = Date.now() - start;

      await prisma.syncOutgoingWebhook.update({
        where: { id: row.id },
        data: {
          lastTriggered: new Date(),
          ...(response.ok
            ? { successCount: { increment: 1 }, lastError: null }
            : { errorCount: { increment: 1 }, lastError: `HTTP ${response.status}` }),
        },
      });

      return {
        success: response.ok,
        statusCode: response.status,
        latencyMs,
        message: response.ok
          ? `Delivered successfully (HTTP ${response.status})`
          : `Destination returned HTTP ${response.status}`,
      };
    } catch (err: any) {
      const latencyMs = Date.now() - start;
      const errMsg = err?.message || 'Error delivering webhook';
      await prisma.syncOutgoingWebhook.update({
        where: { id: row.id },
        data: {
          lastTriggered: new Date(),
          errorCount: { increment: 1 },
          lastError: errMsg,
        },
      });
      return {
        success: false,
        statusCode: 0,
        latencyMs,
        message: errMsg,
      };
    }
  }
}

export const outgoingWebhooksService = new OutgoingWebhooksService();
