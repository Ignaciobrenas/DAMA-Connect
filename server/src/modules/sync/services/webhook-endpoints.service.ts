import { randomBytes } from 'crypto';
import { prisma } from '../../../prisma';
import { SecretCipher } from '../crypto/secret-cipher';
import { safeJsonParse, SyncHttpError } from '../types/sync.types';
import {
  decideInboundFilter,
  InboundFilterConfig,
  isWooCommerceActivationPing,
  verifyWebhookSignature,
} from './webhook-signature.util';
import { syncTasksService } from './sync-tasks.service';

export type WebhookPlatform =
  | 'shopify'
  | 'woocommerce'
  | 'prestashop'
  | 'stripe'
  | 'github'
  | 'outvio'
  | 'n8n'
  | 'generic';

export interface CreateWebhookEndpointInput {
  name?: string;
  connectionId: string;
  taskTypeId: string;
  config?: { inboundFilter?: InboundFilterConfig } & Record<string, unknown>;
}

function inferPlatform(channelTypeName?: string): WebhookPlatform {
  const n = (channelTypeName || '').toLowerCase();
  if (n.includes('shopify')) return 'shopify';
  if (n.includes('woocommerce') || n.includes('woo')) return 'woocommerce';
  if (n.includes('prestashop')) return 'prestashop';
  if (n.includes('stripe')) return 'stripe';
  if (n.includes('github')) return 'github';
  if (n.includes('outvio')) return 'outvio';
  if (n.includes('n8n')) return 'n8n';
  return 'generic';
}

function buildInstructions(platform: WebhookPlatform, url: string) {
  switch (platform) {
    case 'shopify':
      return {
        platform: 'Shopify',
        header: 'X-Shopify-Hmac-SHA256',
        steps: [
          'Open Shopify Admin -> Settings -> Notifications -> Webhooks.',
          `Paste delivery URL: ${url}`,
          'Create a webhook-type SyncApiKey in DAMA-Connect to verify the HMAC signature.',
        ],
      };
    case 'woocommerce':
      return {
        platform: 'WooCommerce',
        header: 'X-WC-Webhook-Signature',
        steps: [
          'Open WooCommerce -> Settings -> Advanced -> Webhooks -> Add webhook.',
          `Paste delivery URL: ${url}`,
          'Enter the shared secret (webhook SyncApiKey). WooCommerce activation pings are automatically accepted with 200 OK.',
        ],
      };
    case 'outvio':
      return {
        platform: 'Outvio (Public Access Code)',
        header: 'None (URL Access Token)',
        steps: [
          'Open Outvio -> Settings -> Integrations -> Webhooks.',
          `Paste this private token-scoped URL: ${url}`,
        ],
      };
    default:
      return {
        platform,
        header: 'X-Webhook-Signature',
        steps: [
          `Configure your external platform to POST JSON events to: ${url}`,
          'Sign the JSON body with HMAC-SHA256 using your webhook SyncApiKey in X-Webhook-Signature.',
        ],
      };
  }
}

function formatEndpoint(row: any) {
  return {
    ...row,
    config: safeJsonParse<Record<string, unknown>>(row.config, {}),
  };
}

export class WebhookEndpointsService {
  public async listEndpoints(
    tenantId: string,
    filters: { connectionId?: string; taskTypeId?: string; platform?: string; status?: string } = {}
  ) {
    const rows = await prisma.syncWebhookEndpoint.findMany({
      where: {
        tenantId,
        ...(filters.connectionId ? { connectionId: filters.connectionId } : {}),
        ...(filters.taskTypeId ? { taskTypeId: filters.taskTypeId } : {}),
        ...(filters.platform ? { platform: filters.platform } : {}),
        ...(filters.status ? { status: filters.status } : {}),
      },
      include: {
        connection: { include: { channel: true, environment: true } },
        taskType: true,
        _count: { select: { events: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return rows.map(formatEndpoint);
  }

  public async getEndpointById(tenantId: string, id: string) {
    const row = await prisma.syncWebhookEndpoint.findFirst({
      where: { id, tenantId },
      include: {
        connection: { include: { channel: true, environment: true } },
        taskType: true,
      },
    });
    if (!row) {
      throw new SyncHttpError(404, `Webhook endpoint "${id}" not found`);
    }
    const successRate =
      row.receivedCount > 0
        ? Math.round(((row.receivedCount - row.errorCount) / row.receivedCount) * 1000) / 10
        : 100;
    return {
      ...formatEndpoint(row),
      statistics: {
        receivedCount: row.receivedCount,
        errorCount: row.errorCount,
        successRate,
        lastReceivedAt: row.lastReceivedAt,
      },
    };
  }

  public async createEndpoint(
    tenantId: string,
    input: CreateWebhookEndpointInput,
    userId?: string,
    publicBaseUrl?: string
  ) {
    const connection = await prisma.syncConnection.findFirst({
      where: { id: input.connectionId, tenantId },
      include: { channel: { include: { channelType: true } } },
    });
    if (!connection) {
      throw new SyncHttpError(404, `Connection "${input.connectionId}" not found`);
    }

    const taskType = await prisma.syncTaskType.findFirst({
      where: { id: input.taskTypeId, tenantId },
    });
    if (!taskType) {
      throw new SyncHttpError(404, `Task type "${input.taskTypeId}" not found`);
    }

    const platform = inferPlatform(connection.channel?.channelType?.name);
    const name =
      input.name?.trim() || `${connection.channel?.name || 'Webhook'} - ${taskType.name}`;
    const base = (
      publicBaseUrl ||
      process.env.PUBLIC_API_URL ||
      `http://localhost:${process.env.PORT || 4000}`
    ).replace(/\/$/, '');

    const accessCode = platform === 'outvio' ? randomBytes(12).toString('base64url') : null;

    const created = await prisma.syncWebhookEndpoint.create({
      data: {
        tenantId,
        name,
        connectionId: connection.id,
        taskTypeId: taskType.id,
        platform,
        status: 'active',
        url: 'pending',
        accessCode,
        config: JSON.stringify(input.config || {}),
        createdById: userId || null,
      },
    });

    const resolvedUrl =
      platform === 'outvio' && accessCode
        ? `${base}/api/sync/webhooks/public/${accessCode}`
        : `${base}/api/sync/webhooks/receive/${created.id}`;

    const updated = await prisma.syncWebhookEndpoint.update({
      where: { id: created.id },
      data: { url: resolvedUrl },
      include: {
        connection: { include: { channel: true, environment: true } },
        taskType: true,
      },
    });

    return {
      ...formatEndpoint(updated),
      instructions: buildInstructions(platform, resolvedUrl),
    };
  }

  public async updateEndpoint(
    tenantId: string,
    id: string,
    patch: { name?: string; status?: string; taskTypeId?: string; config?: Record<string, unknown> }
  ) {
    const existing = await prisma.syncWebhookEndpoint.findFirst({ where: { id, tenantId } });
    if (!existing) {
      throw new SyncHttpError(404, `Webhook endpoint "${id}" not found`);
    }

    const updated = await prisma.syncWebhookEndpoint.update({
      where: { id },
      data: {
        ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.taskTypeId !== undefined ? { taskTypeId: patch.taskTypeId } : {}),
        ...(patch.config !== undefined ? { config: JSON.stringify(patch.config) } : {}),
      },
      include: {
        connection: { include: { channel: true, environment: true } },
        taskType: true,
      },
    });
    return formatEndpoint(updated);
  }

  public async deleteEndpoint(tenantId: string, id: string) {
    const existing = await prisma.syncWebhookEndpoint.findFirst({ where: { id, tenantId } });
    if (!existing) {
      throw new SyncHttpError(404, `Webhook endpoint "${id}" not found`);
    }
    await prisma.syncWebhookEndpoint.delete({ where: { id } });
    return { deleted: true, id };
  }

  public async getEvents(tenantId: string, webhookEndpointId: string, limit = 30) {
    const existing = await prisma.syncWebhookEndpoint.findFirst({
      where: { id: webhookEndpointId, tenantId },
    });
    if (!existing) {
      throw new SyncHttpError(404, `Webhook endpoint "${webhookEndpointId}" not found`);
    }

    const events = await prisma.syncWebhookEvent.findMany({
      where: { webhookEndpointId, tenantId },
      orderBy: { receivedAt: 'desc' },
      take: limit,
    });
    return events.map((ev) => ({
      ...ev,
      payload: safeJsonParse<Record<string, unknown>>(ev.payload, {}),
    }));
  }

  public async testEndpoint(tenantId: string, id: string) {
    const endpoint = await prisma.syncWebhookEndpoint.findFirst({
      where: { id, tenantId },
      include: { connection: true, taskType: true },
    });
    if (!endpoint) {
      throw new SyncHttpError(404, `Webhook endpoint "${id}" not found`);
    }
    if (endpoint.status === 'inactive') {
      return {
        success: false,
        message: 'Webhook endpoint is inactive.',
      };
    }

    if (endpoint.platform !== 'outvio') {
      const apiKey = await prisma.syncApiKey.findFirst({
        where: {
          tenantId,
          connectionId: endpoint.connectionId,
          type: 'webhook',
          status: 'active',
        },
      });
      if (!apiKey) {
        return {
          success: false,
          message:
            'Missing active "webhook" SyncApiKey linked to this connection for fail-closed HMAC verification.',
        };
      }
    }

    return {
      success: true,
      message: `Endpoint properly configured for ${endpoint.platform} -> ${endpoint.taskType.name}`,
      url: endpoint.url,
    };
  }

  public async verifyPublicEndpoint(webhookEndpointId: string) {
    const endpoint = await prisma.syncWebhookEndpoint.findUnique({
      where: { id: webhookEndpointId },
      select: { id: true, status: true },
    });
    return endpoint;
  }

  public async receiveSignedWebhook(
    webhookEndpointId: string,
    rawBody: Buffer | undefined,
    body: Record<string, unknown>,
    headers: Record<string, string | string[] | undefined>
  ): Promise<{ statusCode: number; payload: Record<string, unknown> }> {
    const startTime = Date.now();
    const endpoint = await prisma.syncWebhookEndpoint.findUnique({
      where: { id: webhookEndpointId },
    });
    if (!endpoint) {
      return { statusCode: 404, payload: { error: 'Webhook endpoint not found', webhookEndpointId } };
    }
    if (endpoint.status !== 'active' && endpoint.status !== 'testing') {
      return { statusCode: 403, payload: { error: 'Webhook endpoint is inactive', webhookEndpointId } };
    }

    if (isWooCommerceActivationPing(endpoint.platform, headers, rawBody)) {
      return { statusCode: 200, payload: { received: true, webhookEndpointId, ping: true } };
    }

    const webhookKey = await prisma.syncApiKey.findFirst({
      where: {
        tenantId: endpoint.tenantId,
        connectionId: endpoint.connectionId,
        type: 'webhook',
        status: 'active',
      },
    });
    if (!webhookKey) {
      await this.recordEvent(endpoint, false, 'No webhook HMAC secret configured', undefined, startTime, body);
      return {
        statusCode: 401,
        payload: { error: 'No active webhook SyncApiKey configured for HMAC verification' },
      };
    }

    const secret = SecretCipher.decryptString(webhookKey.keyValue);
    const bodyBuffer = rawBody || Buffer.from(JSON.stringify(body || {}));
    const isValid = verifyWebhookSignature(bodyBuffer, headers, secret, endpoint.platform);
    if (!isValid) {
      await this.recordEvent(endpoint, false, 'Invalid HMAC signature', undefined, startTime, body);
      return { statusCode: 401, payload: { error: 'Invalid webhook signature' } };
    }

    return this.processAuthenticatedWebhook(endpoint, body, headers, startTime);
  }

  public async receivePublicCodeWebhook(
    accessCode: string,
    body: Record<string, unknown>,
    headers: Record<string, string | string[] | undefined>
  ): Promise<{ statusCode: number; payload: Record<string, unknown> }> {
    const startTime = Date.now();
    const endpoint = await prisma.syncWebhookEndpoint.findUnique({
      where: { accessCode },
    });
    if (!endpoint) {
      return { statusCode: 404, payload: { error: 'Invalid public webhook access code' } };
    }
    if (endpoint.status !== 'active' && endpoint.status !== 'testing') {
      return { statusCode: 403, payload: { error: 'Webhook endpoint is inactive' } };
    }
    return this.processAuthenticatedWebhook(endpoint, body, headers, startTime);
  }

  private async processAuthenticatedWebhook(
    endpoint: any,
    body: Record<string, unknown>,
    headers: Record<string, string | string[] | undefined>,
    startTime: number
  ): Promise<{ statusCode: number; payload: Record<string, unknown> }> {
    const cfg = safeJsonParse<Record<string, any>>(endpoint.config, {});
    const decision = decideInboundFilter({ body, headers }, cfg.inboundFilter);
    if (!decision.allowed) {
      await prisma.syncWebhookEvent.create({
        data: {
          tenantId: endpoint.tenantId,
          webhookEndpointId: endpoint.id,
          eventType: this.extractEventType(headers, body, endpoint.platform),
          status: 'filtered',
          responseTime: Date.now() - startTime,
          error: decision.reason || 'Filtered by inbound rule',
          processedAt: new Date(),
        },
      });
      return {
        statusCode: 200,
        payload: { received: true, filtered: true, webhookEndpointId: endpoint.id },
      };
    }

    const eventType = this.extractEventType(headers, body, endpoint.platform);
    await this.recordEvent(endpoint, true, undefined, eventType, startTime);

    const taskResult = await syncTasksService.executeFromWebhook(endpoint.tenantId, {
      taskTypeId: endpoint.taskTypeId,
      connectionId: endpoint.connectionId,
      webhookEndpointId: endpoint.id,
      platform: endpoint.platform,
      payload: body,
    });

    return {
      statusCode: 200,
      payload: {
        received: true,
        webhookEndpointId: endpoint.id,
        taskId: taskResult.taskId,
      },
    };
  }

  private async recordEvent(
    endpoint: any,
    success: boolean,
    errorMsg: string | undefined,
    eventType: string | undefined,
    startTime: number,
    failedPayload?: Record<string, unknown>
  ) {
    const responseTime = Math.max(1, Date.now() - startTime);
    await prisma.$transaction([
      prisma.syncWebhookEndpoint.update({
        where: { id: endpoint.id },
        data: {
          lastReceivedAt: new Date(),
          receivedCount: { increment: 1 },
          ...(success ? {} : { errorCount: { increment: 1 }, lastError: errorMsg }),
        },
      }),
      prisma.syncWebhookEvent.create({
        data: {
          tenantId: endpoint.tenantId,
          webhookEndpointId: endpoint.id,
          eventType: eventType || null,
          status: success ? 'success' : 'failed',
          responseTime,
          error: errorMsg || null,
          payload: failedPayload ? JSON.stringify(failedPayload) : '{}',
          processedAt: new Date(),
        },
      }),
    ]);
  }

  private extractEventType(
    headers: Record<string, string | string[] | undefined>,
    body: Record<string, unknown>,
    platform: string
  ): string | undefined {
    const h = (k: string) => {
      const v = headers[k];
      return Array.isArray(v) ? v[0] : v;
    };
    if (platform === 'shopify') return h('x-shopify-topic');
    if (platform === 'woocommerce') return h('x-wc-webhook-topic');
    if (platform === 'github') return h('x-github-event');
    if (platform === 'stripe') return (body as any)?.type;
    return (body as any)?.event || (body as any)?.event_type || (body as any)?.type || (body as any)?.status;
  }
}

export const webhookEndpointsService = new WebhookEndpointsService();
